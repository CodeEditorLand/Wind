/**
 * # Wind/Source/Service/Correlation.ts: sender half of IPC cancellation - mints correlation ids and emits `Cancel` envelopes.
 *
 * @module Service/Correlation
 *
 * ## Contract
 *
 * - `NextCorrelationID()` returns `<ID_PREFIX>-<salt>-<counter>`, monotonic within the document and salted once per document with four random bytes.
 * - `RequestWithCorrelation(Invoke, Method, Params, Options)` sends `MountainIPCInvoke` with `correlationId` as a sibling of `method` and `params`, and rejects with `CancelledError` when `Options.Signal`, `Options.Token` or `Options.TimeoutMs` fires first.
 * - `RequestWithCancellation(CorrelationID, Options, Send, OnAbandon)` is the shared cancellation race both arms use: the Tauri arm passes `EmitCancel`, the gRPC arm (`Service/GrpcChannelClient.ts`) passes `RendererService.Cancel`; an already-cancelled caller sends nothing.
 * - `EmitCancel(Invoke, CorrelationID, Reason)` sends a `MountainIPCReceiveMessage` envelope carrying `channel: "wind"`, `Kind: "Cancel"`, `Type: "cancel"` and `Reason`, and never awaits or throws.
 * - A caller whose signal or token is already cancelled throws `CancelledError` without invoking the host.
 *
 * ## Limits
 *
 * - Only requests that pass through `RequestWithCorrelation` carry a correlation id; direct `MountainIPCInvoke` callers do not.
 * - Mountain's acknowledgement of a cancel is not observed; the caller's promise settles locally.
 * - `Sky/Source/Function/Sky/Bridge/Correlation.ts` mirrors these wire constants and envelopes and must change with this module.
 *
 * Because: `correlationId` sits beside `method` and `params` so the handler's positional parameter array is untouched, and a per-document salt keeps a stale cancel from naming a fresh request after reload.
 */

/** Tauri command that carries a request. */
const REQUEST_COMMAND = "MountainIPCInvoke";

/** Tauri command that carries an envelope, including a cancel. */
const CANCEL_COMMAND = "MountainIPCReceiveMessage";

/** Channel stamped on a cancel envelope - scopes Mountain's tombstone registry. */
const CANCEL_CHANNEL = "wind";

/** Prefix on every id this tier mints. */
const ID_PREFIX = "wind";

/** Tauri invoke signature this module needs - no dependency on the Tauri types. */
export type InvokeFn = (
	Command: string,

	Args?: Record<string, unknown>,
) => Promise<unknown>;

/**
 * Structural mirror of VS Code's `CancellationToken`, so this module does not
 * import the workbench just to name the type. `TauriChannel.call` receives one
 * from the channel clients that pass a token.
 */
export type CancellationTokenLike = {
	readonly isCancellationRequested?: boolean;

	onCancellationRequested?: (
		Listener: (Event?: unknown) => void,
	) => { dispose(): void } | undefined;
};

/** Where a caller's abandonment can come from. */
export type Cancellation = {
	readonly Signal?: AbortSignal;

	readonly Token?: CancellationTokenLike;

	readonly TimeoutMs?: number;
};

/** Monotonic counter folded into each minted id. */
let _Counter = 0;

/**
 * Per-document salt. A reload resets the counter, and a stale cancel from the
 * previous document could otherwise name a fresh request's id.
 */
const _Salt = ((): string => {
	try {
		const Bytes = new Uint8Array(4);

		crypto.getRandomValues(Bytes);

		return Array.from(Bytes, (B) => B.toString(16).padStart(2, "0")).join(
			"",
		);
	} catch {
		return Math.random().toString(16).slice(2, 10);
	}
})();

/**
 * Mint the next correlation id: monotonic within the document, salted per
 * document. A counter - not a UUID - because Mountain's own registry is a set
 * keyed by this string and a monotonic id makes a log line readable.
 */
export function NextCorrelationID(): string {
	_Counter += 1;

	return `${ID_PREFIX}-${_Salt}-${_Counter}`;
}

/** The typed rejection a cancelled request produces. */
export class CancelledError extends Error {
	/** Correlation id of the request that was cancelled. */
	readonly CorrelationID: string;

	/** Reason the caller abandoned the request (`aborted`, `cancelled` or `timeout`). */
	readonly Reason: string;

	constructor(CorrelationID: string, Reason: string) {
		super(`IPC request ${CorrelationID} cancelled (${Reason})`);

		this.name = "CancelledError";

		this.CorrelationID = CorrelationID;

		this.Reason = Reason;
	}
}

/**
 * Send a `Cancel` envelope for `CorrelationId`.
 *
 * Fire-and-forget on purpose: a cancel must never delay the rejection it
 * accompanies, and a host without the Tauri invoke channel has nothing to
 * cancel. Mountain acknowledges the envelope by emitting a cancelled
 * completion on the same channel; this tier does not listen for it because the
 * caller's promise is already settled by `RequestWithCorrelation`.
 */
export function EmitCancel(
	Invoke: InvokeFn,

	CorrelationID: string,

	Reason: string,
): void {
	try {
		void Invoke(CANCEL_COMMAND, {
			message: {
				channel: CANCEL_CHANNEL,

				data: {
					CorrelationId: CorrelationID,

					Kind: "Cancel",

					Reason,

					Type: "cancel",
				},

				sender: CANCEL_CHANNEL,

				timestamp: Date.now(),
			},
		}).catch(() => {});
	} catch {}
}

/** Settled result of the request/abandonment race. */
type Outcome<T> = { Ok: true; Value: T } | { Ok: false; Error: unknown };

/**
 * Race one request against its cancellation sources.
 *
 * Shared by the Tauri invoke arm (`RequestWithCorrelation`) and the gRPC arm
 * (`GrpcChannelClient`): both mint a correlation id, send under it, and call
 * `OnAbandon` with the reason when `Signal`, `Token` or `TimeoutMs` fires.
 *
 * - No cancellation source: `Send` is awaited directly, no race.
 * - A caller that is ALREADY cancelled sends nothing and rejects with
 *   `CancelledError` without calling `OnAbandon`.
 * - The returned promise never resolves after a cancel - the losing branch is
 *   folded into an outcome value, so no rejection is left unhandled.
 */
export async function RequestWithCancellation<T>(
	CorrelationID: string,

	Options: Cancellation,

	Send: () => Promise<T>,

	OnAbandon: (Reason: string) => void,
): Promise<T> {
	if (
		Options.Signal === undefined &&
		Options.Token === undefined &&
		!(typeof Options.TimeoutMs === "number" && Options.TimeoutMs > 0)
	) {
		return Send();
	}

	let Settled = false;

	let Detach: (() => void) | undefined;

	let Timer: ReturnType<typeof setTimeout> | undefined;

	let Fire: ((Reason: string) => void) | undefined;

	let PreCancelled: string | undefined;

	const Abandoned = new Promise<Outcome<T>>((Resolve) => {
		Fire = (Reason: string) => {
			if (Settled) return;

			Settled = true;

			OnAbandon(Reason);

			Resolve({
				Error: new CancelledError(CorrelationID, Reason),
				Ok: false,
			});
		};
	});

	const OnAbort = (): void => Fire?.("aborted");

	if (Options.Signal) {
		const Signal = Options.Signal;

		if (Signal.aborted) {
			PreCancelled = "aborted";
		} else {
			Signal.addEventListener("abort", OnAbort, { once: true });

			Detach = () => Signal.removeEventListener("abort", OnAbort);
		}
	}

	if (PreCancelled === undefined && Options.Token) {
		const Token = Options.Token;

		if (Token.isCancellationRequested) {
			PreCancelled = "cancelled";
		} else if (typeof Token.onCancellationRequested === "function") {
			const Subscription = Token.onCancellationRequested(OnAbort);

			const PreviousDetach = Detach;

			Detach = () => {
				PreviousDetach?.();

				Subscription?.dispose?.();
			};
		}
	}

	if (PreCancelled === undefined) {
		const TimeoutMs = Options.TimeoutMs;

		if (typeof TimeoutMs === "number" && TimeoutMs > 0) {
			Timer = setTimeout(() => Fire?.("timeout"), TimeoutMs);
		}
	}

	// Nothing left the process, so there is nothing to cancel downstream.
	if (PreCancelled !== undefined) {
		Detach?.();

		throw new CancelledError(CorrelationID, PreCancelled);
	}

	let Pending: Promise<Outcome<T>>;

	try {
		Pending = Send().then(
			(Value) => ({ Ok: true as const, Value: Value as T }),

			(Error: unknown) => ({ Error, Ok: false as const }),
		);
	} catch (Error) {
		Settled = true;

		if (Timer !== undefined) clearTimeout(Timer);

		Detach?.();

		throw Error;
	}

	const SettledOutcome = await Promise.race([Pending, Abandoned]);

	Settled = true;

	if (Timer !== undefined) clearTimeout(Timer);

	Detach?.();

	if (!SettledOutcome.Ok) throw SettledOutcome.Error;

	return SettledOutcome.Value;
}

/**
 * Send one request under a fresh correlation id, and cancel it if the caller
 * walks away.
 *
 * - `Signal` (AbortSignal) and `Token` (VS Code-style cancellation token) are
 *   both watched; whichever fires first wins.
 * - `TimeoutMs` takes the same path, so a hung Mountain handler cancels
 *   instead of leaving the caller pending forever.
 * - A caller that is ALREADY cancelled sends nothing: there is no in-flight
 *   request for Mountain to stop, so the promise rejects without a cancel
 *   envelope.
 * - The returned promise never resolves after a cancel - the losing branch is
 *   folded into an outcome value, so no rejection is left unhandled.
 */
export async function RequestWithCorrelation<T>(
	Invoke: InvokeFn,

	Method: string,

	Params: unknown[],

	Options: Cancellation = {},
): Promise<T> {
	const CorrelationID = NextCorrelationID();

	// `correlationId` is a sibling of `method`/`params`: Tauri deserialises
	// command arguments by name, so the handler's positional `params` array
	// is untouched and the field is available to the Rust side as a fourth
	// (optional) argument.
	return RequestWithCancellation(
		CorrelationID,

		Options,

		() =>
			Invoke(REQUEST_COMMAND, {
				correlationId: CorrelationID,

				method: Method,

				params: Params,
			}) as Promise<T>,

		(Reason) => EmitCancel(Invoke, CorrelationID, Reason),
	);
}
