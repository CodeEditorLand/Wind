/** Build one abort signal from an optional caller signal and timeout. */

import type gRPCRequestOptions from "../Contract/Transport/gRPCRequestOptions.js";

export default (
	Options: gRPCRequestOptions = {},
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

	const Timer = HasTimeout
		? setTimeout(() => Controller.abort(), TimeoutMs)

		: undefined;

	return {
		Cleanup: () => {
			if (Caller) Caller.removeEventListener("abort", OnAbort);

			if (Timer !== undefined) clearTimeout(Timer);
		},

		Signal: Controller.signal,
	};
};
