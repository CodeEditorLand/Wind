/** Resolve the effective deadline, degrading invalid inputs to the documented default. */

import DEFAULT_TIMEOUT_MS from "../Value/DEFAULT_TIMEOUT_MS.js";

import MAX_TIMEOUT_MS from "../Value/MAX_TIMEOUT_MS.js";

export default (TimeoutMs: number | undefined): number => {

	if (TimeoutMs === undefined) return DEFAULT_TIMEOUT_MS;

	if (
		typeof TimeoutMs !== "number" ||
		!Number.isFinite(TimeoutMs) ||
		TimeoutMs <= 0
	) {
		console.warn(
			`[MistWS] invalid TimeoutMs (${String(TimeoutMs)}); using default ${DEFAULT_TIMEOUT_MS}ms`,
		);

		return DEFAULT_TIMEOUT_MS;
	}

	if (TimeoutMs > MAX_TIMEOUT_MS) {
		console.warn(
			`[MistWS] TimeoutMs ${TimeoutMs}ms exceeds ceiling ${MAX_TIMEOUT_MS}ms; clamping`,
		);

		return MAX_TIMEOUT_MS;
	}

	return TimeoutMs;
};
