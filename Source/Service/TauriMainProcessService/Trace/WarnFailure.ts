/** Report an IPC failure to the dev-log sink in dev builds. */

import _DevLogForward from "./_DevLogForward.js";

import _SafeError from "./_SafeError.js";

declare const __DEV__: boolean | undefined;

export default (Operation: string, Error: unknown): void => {

	try {
		if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

		_DevLogForward(
			"ipc-failure",

			`failure ${Operation} err=${_SafeError(Error)}`,
		);
	} catch {}
};
