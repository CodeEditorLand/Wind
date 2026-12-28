/** Emit a warning through the installed logger, if any. Never throws. */

import State from "../State.js";

export default (Message: string): void => {

	const Emit = State.Logger;

	if (typeof Emit !== "function") return;

	try {
		Emit(Message);
	} catch {}
};
