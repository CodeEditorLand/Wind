/**
 * Warn about a malformed reply, at most `_ParseWarnLimit` times per window.
 * Degrades silently if logging is unavailable; never throws or reconnects.
 */

import State from "../State.js";

import _ParseWarnLimit from "../Value/_ParseWarnLimit.js";

import _ParseWarnWindowMs from "../Value/_ParseWarnWindowMs.js";

export default (
	Raw: unknown,

	Method?: string,

	ID?: number | null,
): void => {

	const Now = Date.now();

	if (Now - State.ParseWarnStart >= _ParseWarnWindowMs) {
		if (State.ParseWarnSuppressed > 0) {
			try {
				console.warn(
					`[MistWS] suppressed ${State.ParseWarnSuppressed} malformed reply warning(s)`,
				);
			} catch (_LoggingError) {}

			State.ParseWarnSuppressed = 0;
		}

		State.ParseWarnStart = Now;

		State.ParseWarnCount = 0;
	}

	State.ParseWarnCount++;

	if (State.ParseWarnCount > _ParseWarnLimit) {
		State.ParseWarnSuppressed++;

		return;
	}

	try {
		console.warn(
			`[MistWS] malformed reply dropped: method=${Method ?? "unknown"} id=${ID === undefined || ID === null ? "unknown" : String(ID)} preview=${typeof Raw === "string" ? Raw.slice(0, 256) : "<non-string frame>"}`,
		);
	} catch (_LoggingError) {}
};
