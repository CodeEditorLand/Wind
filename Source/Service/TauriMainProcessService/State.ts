/** Module state for the dev-log buffer and stub warnings. */

import {
	SystemClock,
	type Clock,
	type Timer,
} from "@codeeditorland/common/Target/Function/Clock.js";

const Value = {

	/** Clock that schedules the dev-log flush; tests may replace it. */
	Clock: SystemClock as Clock,

	DevLogBuffer: [] as Array<{ Tag: string; Message: string }>,

	DevLogDropped: 0,

	DevLogFlushTimer: null as Timer | null,

	DevLogSinkFailures: 0,

	WarnedStubChannels: new Set<string>(),
};

export default Value;
