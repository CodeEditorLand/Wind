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

import {
	Origin,
	ReadOrigin,
} from "@codeeditorland/common/Target/Function/Origin.js";

import Intercept from "./Intercept.js";

import { IsEnabled } from "../Gate.js";

export default (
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
				Origin: ReadOrigin(args) ?? Origin.Wind,
				method: m,
				params: p,
			});
		});
	};
};
