/**
 * # Wind/Source/Shim/IPCInterceptor.ts: gates Tauri `MountainIPCInvoke` calls through the SwallowMap and RedirectBus.
 *
 * @module Wind/Shim/IPCInterceptor
 *
 * ## Contract
 *
 * - When `Gate.IsEnabled` is false, `createInterceptedInvoke` returns the original invoke unchanged and `Intercept` forwards to it.
 * - Only `command === "MountainIPCInvoke"` with a non-empty `args.method` is intercepted; every other command passes through.
 * - `SWALLOW` honours the decision's `redirectTo`: `Wind`/`Sky` route to `RedirectBus` (rejecting with an explicit error when no handler is registered instead of resolving `undefined`), `Mountain` forwards to the original invoke, and `Cocoon` forwards through the original invoke as `cocoon:request` with `[method, params]`; `MIXED` routes to `RedirectBus` and fires the original without awaiting it; `DISCARD` returns `null`; `PASSTHROUGH` and any unknown action call the original.
 * - The `SwallowMap.decide` call receives the intercepted `params` array, so a rule's parameter-aware condition sees the arguments.
 *
 * ## Limits
 *
 * - Reads only `args.method` and `args.params`; all other invoke arguments are forwarded untouched.
 */

import { IsEnabled } from "./Gate.js";

import { RedirectBus } from "./RedirectBus.js";

import { SwallowMap } from "./SwallowMap.js";

import { IPCChannelError } from "../Types/Error/IPCChannelError.js";

import type { SwallowDecision } from "./Type.js";

/**
 * Intercept an IPC invoke call.
 *
 * @param method - IPC method name (e.g., "statusbar:set")
 * @param params - Parameters array
 * @param originalInvoke - The original invoke function (for passthrough)
 * @returns The result, from either Land's handler or the original IPC
 */
const Intercept = async (
	method: string,

	params: unknown[],

	originalInvoke: (method: string, params: unknown[]) => Promise<unknown>,
): Promise<unknown> => {
	// Fast path: shim disabled — passthrough
	if (!IsEnabled) {
		return originalInvoke(method, params);
	}

	const Decision = SwallowMap.decide(
		method,

		params,
	) satisfies SwallowDecision;

	/** Dispatch one swallowed method to the target named by its decision. */
	const RouteSwallowed = (): Promise<unknown> => {
		switch (Decision.redirectTo) {
			case "Mountain":
				// Mountain owns the handler; forward the call unchanged.
				return originalInvoke(method, params);

			case "Cocoon":
				// Cocoon owns the handler; reach it through Mountain's
				// `cocoon:request` bridge (`[method, params]`).
				return originalInvoke("cocoon:request", [method, params]);

			case "Wind":
			case "Sky":
				if (!RedirectBus.hasHandler(method)) {
					throw new IPCChannelError(
						method,

						"no RedirectBus handler for swallowed method",
					);
				}

				return RedirectBus.route(method, params);

			default:
				return RedirectBus.route(method, params);
		}
	};

	switch (Decision.action) {
		case "SWALLOW":
			// Land handles it. VS Code NEVER sees this event.
			return RouteSwallowed();

		case "MIXED":
			// Land handles it AND VS Code handles it.
			// Land's result wins; VS Code result is fire-and-forget.
			const landResult = await RedirectBus.route(method, params);

			originalInvoke(method, params).catch(() => {
				/* fire-and-forget — Land's result already returned */
			});

			return landResult;

		case "DISCARD":
			// Silently dropped. Caller gets null.
			return null;

		case "PASSTHROUGH":
		default:
			// VS Code handles it normally. Land doesn't interfere.
			return originalInvoke(method, params);
	}
};

/**
 * Create a wrapped version of Tauri's `invoke` function.
 *
 * Usage in TauriMainProcessService:
 *   const invoke = createInterceptedInvoke(originalInvoke);
 *   // Then use `invoke` instead of `originalInvoke` everywhere
 *
 * @param originalInvoke - The real Tauri invoke function (e.g., from @tauri-apps/api/core)
 * @returns A wrapped invoke function that routes through the shim
 */
const createInterceptedInvoke = (
	originalInvoke: (
		cmd: string,

		args: Record<string, unknown>,
	) => Promise<unknown>,
) => {
	// Shim disabled: hand back the original function itself. Wrapping it in a
	// new async closure per invoke allocated a wrapper and an inner callback
	// for a call that always passed through.
	if (!IsEnabled) {
		return originalInvoke as (
			command: string,

			args?: Record<string, unknown>,
		) => Promise<unknown>;
	}

	return async (
		command: string,

		args: Record<string, unknown> = {},
	): Promise<unknown> => {
		// Only intercept MountainIPCInvoke calls
		if (command !== "MountainIPCInvoke") {
			return originalInvoke(command, args);
		}

		const method = args["method"] as string;

		const params = (args["params"] || []) as unknown[];

		if (!method) {
			return originalInvoke(command, args);
		}

		return Intercept(method, params, async (m, p) => {
			return originalInvoke(command, {
				...args,
				method: m,
				params: p,
			});
		});
	};
};

export { Intercept, createInterceptedInvoke };
