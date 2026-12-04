/**
 * @module Service/MountainInvoke
 *
 * Low-level Tauri invoke helpers used by TauriChannel and TauriMainProcessService.
 * Isolated here so the routing layer (TauriMainProcessService) imports a named
 * dependency instead of inlining a raw window.__TAURI__ access.
 *
 * Both helpers send through `Service/Correlation`, so every request leaves with
 * a `correlationId` and an abandoned caller cancels the request it names.
 */

import {
	CancelledError,
	RequestWithCorrelation,
	type Cancellation,
	type InvokeFn,
} from "./Correlation.js";

const _DevLogForward = (Tag: string, Message: string): void => {
	try {
		const Internals = (window as any).__TAURI_INTERNALS__;

		const Invoke =
			(window as any).__TAURI__?.core?.invoke ??
			(window as any).__TAURI__?.invoke ??
			Internals?.invoke;

		if (typeof Invoke !== "function") return;

		Invoke("RenderDevLog", {
			Tag,
			Message,
			tag: Tag,
			message: Message,
		}).catch(() => {});
	} catch {}
};

/**
 * Invoke Mountain's `MountainIPCInvoke` Tauri command with the given
 * `method` and `params` array. Logs failures via `_DevLogForward` then
 * re-throws so callers can handle IPC errors.
 *
 * `Options` carries the caller's abandonment sources; a request the caller
 * walks away from is cancelled on the wire and rejects with `CancelledError`.
 */
export async function InvokeMountain(
	Method: string,

	Params: unknown[],

	Options: Cancellation = {},
): Promise<unknown> {
	const Invoke =
		(window as any).__TAURI__?.core?.invoke ??
		(window as any).__TAURI__?.invoke;

	if (typeof Invoke !== "function") return undefined;

	const Start =
		typeof performance !== "undefined" ? performance.now() : Date.now();

	try {
		return await RequestWithCorrelation(
			Invoke as InvokeFn,

			Method,

			Params,

			Options,
		);
	} catch (Error) {
		// A cancelled request is the caller's own doing; logging it would put
		// one line per abandoned keystroke into the dev-log sink.
		if (Error instanceof CancelledError) throw Error;

		const Elapsed =
			(typeof performance !== "undefined"
				? performance.now()
				: Date.now()) - Start;

		_DevLogForward(
			"tauri-invoke",

			`[TauriInvoke] method=${Method} ok=false elapsed_ms=${Elapsed.toFixed(2)} err=${String(Error)}`,
		);

		throw Error;
	}
}

/**
 * Forward a call to Cocoon's Node.js runtime via Mountain's `cocoon:request`
 * bridge. Returns `undefined` when the Tauri invoke channel is unavailable.
 *
 * The correlation id rides along, so a cancel names this request even though
 * Cocoon does not honour it yet. A cancellation is re-thrown rather than
 * folded into `undefined`: a cancelled request must not resolve.
 */
export async function InvokeViaNode(
	Method: string,

	Params: unknown[],

	Options: Cancellation = {},
): Promise<unknown> {
	const Invoke =
		(window as any).__TAURI__?.core?.invoke ??
		(window as any).__TAURI__?.invoke;

	if (typeof Invoke !== "function") return undefined;

	try {
		return await RequestWithCorrelation(
			Invoke as InvokeFn,

			"cocoon:request",

			[Method, Params.length === 1 ? Params[0] : Params],

			Options,
		);
	} catch (Error) {
		if (Error instanceof CancelledError) throw Error;

		return undefined;
	}
}
