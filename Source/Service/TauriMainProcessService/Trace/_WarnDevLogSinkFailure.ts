/** Mark the first and every 100th dev-log sink failure on the tracing channel. */

import State from "../State.js";

import _SafeError from "./_SafeError.js";

declare const __DEV__: boolean | undefined;

export default (Where: string, Err?: unknown): void => {

	try {
		if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

		State.DevLogSinkFailures += 1;

		// First failure and every 100th thereafter - bounded regardless of
		// volume; the running count rides in the mark detail.
		if (
			State.DevLogSinkFailures !== 1 &&
			State.DevLogSinkFailures % 100 !== 0
		)

			return;

		performance.mark(`land:devlog-sink-failure:${Where}`, {
			detail: {
				count: State.DevLogSinkFailures,
				error: _SafeError(Err),
			},
		});
	} catch {}
};
