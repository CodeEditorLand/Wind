/** Module state for the Mist WebSocket transport. */
const Value = {

	ParseWarnCount: 0,

	ParseWarnStart: 0,

	ParseWarnSuppressed: 0,

	config: null as { port: number; secret: string } | null,

	dead: false,

	methods: new Map<number, string>(),

	nextID: 1,

	pending: new Map<number, (result: unknown, error?: string) => void>(),

	reconnectAttempts: 0,

	reconnectStart: 0,

	reconnectTimer: null as ReturnType<typeof setTimeout> | null,

	timers: new Map<number, ReturnType<typeof setTimeout>>(),

	ws: null as WebSocket | null,
};

export default Value;
