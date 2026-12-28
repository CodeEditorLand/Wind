/** Queue one dev-log line, dropping it when the buffer holds 20 entries, and schedule a flush. */

import State from "../State.js";

import { ScheduleTimeout } from "@codeeditorland/common/Target/Function/Clock.js";

import _DevLogFlush from "./_DevLogFlush.js";

declare const __DEV__: boolean | undefined;

export default (Tag: string, Message: string): void => {

	if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

	if (State.DevLogBuffer.length >= 20) {
		State.DevLogDropped += 1;
	} else {
		State.DevLogBuffer.push({ Message, Tag });
	}

	if (State.DevLogFlushTimer === null) {
		State.DevLogFlushTimer = ScheduleTimeout(
			State.Clock,

			_DevLogFlush,

			100,
		);
	}
};
