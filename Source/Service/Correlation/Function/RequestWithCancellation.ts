/**
 * Race one request against its cancellation sources.
 *
 * Shared by the Tauri invoke arm (`RequestWithCorrelation`) and the gRPC arm
 * (`gRPCChannelClient`): both mint a correlation id, send under it, and call
 * `OnAbandon` with the reason when `Signal`, `Token` or `TimeoutMs` fires.
 *
 * - No cancellation source: `Send` is awaited directly, no race.
 * - A caller that is ALREADY cancelled sends nothing and rejects with
 *   `CancelledError` without calling `OnAbandon`.
 * - The returned promise never resolves after a cancel - the losing branch is
 *   folded into an outcome value, so no rejection is left unhandled.
 * - `Options.Clock` (default `SystemClock`) schedules the `TimeoutMs` timer
 *   through the shared `ScheduleTimeout` owner; a test injects `CreateManualClock`
 *   and advances it instead of waiting on the host timer.
 */

import {
	ScheduleTimeout,
	SystemClock,
	type Timer,
} from "@codeeditorland/common/Target/Function/Clock.js";

import type Cancellation from "../Type/Cancellation.js";

import CancelledError from "../Class/CancelledError.js";

import type Outcome from "../Type/Outcome.js";

export default async <T>(
	CorrelationID: string,

	Options: Cancellation,

	Send: () => Promise<T>,

	OnAbandon: (Reason: string) => void,
): Promise<T> => {

	if (
		Options.Signal === undefined &&
		Options.Token === undefined &&
		!(typeof Options.TimeoutMs === "number" && Options.TimeoutMs > 0)
	) {
		return Send();
	}

	let Settled = false;

	let Detach: (() => void) | undefined;

	let Timer: Timer | undefined;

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
			Timer = ScheduleTimeout(
				Options.Clock ?? SystemClock,

				() => Fire?.("timeout"),

				TimeoutMs,
			);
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

		Timer?.Cancel();

		Detach?.();

		throw Error;
	}

	const SettledOutcome = await Promise.race([Pending, Abandoned]);

	Settled = true;

	Timer?.Cancel();

	Detach?.();

	if (!SettledOutcome.Ok) throw SettledOutcome.Error;

	return SettledOutcome.Value;
};
