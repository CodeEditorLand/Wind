/** Module state allocated only after the tracking flag is confirmed on. */
const Value = {

	Installed: false,

	Logger: null as ((Message: string) => void) | null,

	Registered: null as WeakSet<object> | null,

	Tracked: null as WeakSet<object> | null,
};

export default Value;
