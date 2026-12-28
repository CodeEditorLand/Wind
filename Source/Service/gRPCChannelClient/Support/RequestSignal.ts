/**
 * Build one abort signal from an optional caller signal and timeout.
 * The timeout is scheduled through the shared `ScheduleTimeout` owner on the
 * injected `Clock` (second argument, default `SystemClock`).
 */

import {
	ScheduleTimeout,
	SystemClock,
	type Clock,
	type Timer,
} from "@codeeditorland/common/Target/Function/Clock.js";

import type gRPCRequestOptions from "../Contract/Transport/gRPCRequestOptions.js";

export default (
	Options: gRPCRequestOptions = {},

	Clock: Clock = SystemClock,
): {

	Signal: AbortSignal | undefined;

	Cleanup: () => void;
} => {

	const Caller = Options.Signal;

	const TimeoutMs = Options.TimeoutMs;

	const HasTimeout = typeof TimeoutMs === "number" && TimeoutMs > 0;

	if (Caller === undefined && !HasTimeout) {
		return { Cleanup: () => {}, Signal: undefined };
	}

	const Controller = new AbortController();

	const OnAbort = (): void => Controller.abort();

	if (Caller) {
		if (Caller.aborted) Controller.abort();

		else Caller.addEventListener("abort", OnAbort, { once: true });
	}

	const Timer: Timer | undefined = HasTimeout
		? ScheduleTimeout(Clock, () => Controller.abort(), TimeoutMs)

		: undefined;

	return {
		Cleanup: () => {
			if (Caller) Caller.removeEventListener("abort", OnAbort);

			Timer?.Cancel();
		},

		Signal: Controller.signal,
	};
};
