/** Report an IPC failure to the dev-log sink in dev builds. */

import _DevLogForward from "./_DevLogForward.js";

import _SafeError from "./_SafeError.js";

export default (Operation: string, Error: unknown): void => {

	try {
		if (!(import.meta as any).env?.DEV) return;

		_DevLogForward(
			"ipc-failure",

			`failure ${Operation} err=${_SafeError(Error)}`,
		);
	} catch {}
};
