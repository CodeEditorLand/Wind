/** Queue one dev-log line, dropping it when the buffer holds 20 entries, and schedule a flush. */

import State from "../State.js";

import _DevLogFlush from "./_DevLogFlush.js";

export default (Tag: string, Message: string): void => {

	if (State.DevLogBuffer.length >= 20) {
		State.DevLogDropped += 1;
	} else {
		State.DevLogBuffer.push({ Message, Tag });
	}

	if (State.DevLogFlushTimer === null) {
		State.DevLogFlushTimer = setTimeout(_DevLogFlush, 100);
	}
};
