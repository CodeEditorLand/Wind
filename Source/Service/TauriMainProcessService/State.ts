/** Module state for the dev-log buffer and stub warnings. */
const Value = {

	DevLogBuffer: [] as Array<{ Tag: string; Message: string }>,

	DevLogDropped: 0,

	DevLogFlushTimer: null as ReturnType<typeof setTimeout> | null,

	DevLogSinkFailures: 0,

	WarnedStubChannels: new Set<string>(),
};

export default Value;
