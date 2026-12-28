/**
 * Warn about a malformed reply, at most `_ParseWarnLimit` times per window.
 * Degrades silently if logging is unavailable; never throws or reconnects.
 */

import RecordDiagnostic, {
	DiagnosticEvent,
} from "@codeeditorland/common/Target/Function/RecordDiagnostic.js";

import State from "../State.js";

import _ParseWarnLimit from "../Value/_ParseWarnLimit.js";

import _ParseWarnWindowMs from "../Value/_ParseWarnWindowMs.js";

export default (
	Raw: unknown,

	Method?: string,

	ID?: number | null,
): void => {
	const Now = State.clock.Uptime();

	if (
		State.ParseWarnStart < 0 ||
		Now - State.ParseWarnStart >= _ParseWarnWindowMs
	) {
		if (State.ParseWarnSuppressed > 0) {
			RecordDiagnostic(
				DiagnosticEvent.MistMalformedReplySuppressed,

				`[MistWS] suppressed ${State.ParseWarnSuppressed} malformed reply warning(s)`,

				{ Suppressed: State.ParseWarnSuppressed },
			);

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

	RecordDiagnostic(
		DiagnosticEvent.MistMalformedReply,

		"[MistWS] malformed reply dropped",

		{
			ID: ID === undefined || ID === null ? "unknown" : ID,

			Method: Method ?? "unknown",

			Preview:
				typeof Raw === "string"
					? Raw.slice(0, 256)
					: "<non-string frame>",
		},
	);
};
