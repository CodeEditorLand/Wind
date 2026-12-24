/** Module state for the Mist WebSocket transport. */
const Value = {
	ws: null as WebSocket | null,

	config: null as { port: number; secret: string } | null,

	pending: new Map<number, (result: unknown, error?: string) => void>(),

	methods: new Map<number, string>(),

	ParseWarnStart: 0,

	ParseWarnCount: 0,

	ParseWarnSuppressed: 0,

	timers: new Map<number, ReturnType<typeof setTimeout>>(),

	nextID: 1,

	dead: false,

	reconnectAttempts: 0,

	reconnectStart: 0,

	reconnectTimer: null as ReturnType<typeof setTimeout> | null,
};

export default Value;
