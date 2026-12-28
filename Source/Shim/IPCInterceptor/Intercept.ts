/**
 * Intercept an IPC invoke call.
 *
 * @param method - IPC method name (e.g., "statusbar:set")
 * @param params - Parameters array
 * @param originalInvoke - The original invoke function (for passthrough)
 * @returns The result, from either Land's handler or the original IPC
 */

import { IsEnabled } from "../Gate.js";

import RedirectBus from "../RedirectBus.js";

import SwallowMap from "../SwallowMap.js";

import IPCChannelError from "../../Types/Error/IPCChannelError.js";

import Channel from "../../IPC/Channel.js";

import type { SwallowDecision } from "../Type.js";

export default async (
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
				return originalInvoke(Channel.CocoonRequest, [method, params]);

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
