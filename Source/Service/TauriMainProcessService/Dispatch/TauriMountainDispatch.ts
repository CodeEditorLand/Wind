/**
 * The unchanged Tauri default: one `MountainIPCInvoke` through the intercepted
 * Tauri invoke, under `RequestWithCorrelation`.
 */

import _DevLogForward from "../Trace/_DevLogForward.js";

import _ResolveInvoke from "../Tier/_ResolveInvoke.js";

import { createInterceptedInvoke } from "../../../Shim/IPCInterceptor.js";

import type { Cancellation, InvokeFn } from "../../Correlation.js";

import { CancelledError, RequestWithCorrelation } from "../../Correlation.js";

import type {
	MountainDispatch,
	MountainDispatchOptions,
} from "../../../Transport/MountainDispatch.js";

export default class Class implements MountainDispatch {

	constructor(
		private readonly ResolveInvokeFn: () =>
			InvokeFn | undefined = _ResolveInvoke,
	) {}

	/** True when the host exposes a Tauri invoke. */
	Available(): boolean {
		return this.ResolveInvokeFn() !== undefined;
	}

	/** Send `Method` to Mountain through the intercepted `MountainIPCInvoke`, reporting failures to the dev-log sink. */
	async Request<T = unknown>(
		Method: string,

		Params: unknown[],

		Options: MountainDispatchOptions = {},
	): Promise<T> {
		const Invoke = this.ResolveInvokeFn();

		if (Invoke === undefined) {
			// Callers that need an error check `Available()` first; this mirrors
			// the old `InvokeMountain` no-host answer (`undefined`) for
			// fire-and-forget and stream paths.
			return undefined as T;
		}

		// Shim: wrap invoke through IPCInterceptor for TierShim gate.
		// When TierShim is None the interceptor is a no-op passthrough;
		// the build dead-code-eliminates the wrapping when TierShim=None.
		const invoke = createInterceptedInvoke(Invoke);

		// `tauri-invoke` tag: previously fired `_DevLogForward` after EVERY
		// successful (and failed) `MountainIPCInvoke`. Even though
		// Mountain's `dev_log!` macro silently drops disabled tags, the
		// IPC ROUND TRIP that delivers the log line ALREADY HAPPENED -
		// Tauri's invoke channel serialises the call and queues it behind
		// any in-flight invokes. During extension boot this *doubled* IPC
		// traffic and saturated the channel, queueing keystrokes (which
		// share the same WebKit message channel as IPC replies on macOS)
		// behind the log noise. Symptom: the user typed in the editor,
		// nothing visible happened, then later switched focus and the
		// queued keystrokes flushed into the new focused element. Fix: drop
		// the success-case forward; the
		// Rust-side `[DEV:IPC] done: <method> ok=true t_ns=...` line
		// already carries the same data at ns precision and is
		// filterable via `Trace=ipc`. Failures still forward (rare,
		// stack-trace context worth the cost).
		const Start =
			typeof performance !== "undefined" ? performance.now() : Date.now();

		try {
			return await RequestWithCorrelation<T>(
				invoke as InvokeFn,

				Method,

				Params,

				Options as Cancellation,
			);
		} catch (Error) {
			// A cancelled request is the caller's own doing; the dev-log sink must
			// not receive one line per abandoned request.
			if (Error instanceof CancelledError) throw Error;

			_DevLogForward(
				"tauri-invoke",

				`[TauriInvoke] method=${Method} ok=false elapsed_ms=${(
					(typeof performance !== "undefined"
						? performance.now()
						: Date.now()) - Start
				).toFixed(2)} err=${String(Error)}`,
			);

			throw Error;
		}
	}
}
