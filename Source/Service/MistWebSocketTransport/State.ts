/** Module state for the Mist WebSocket transport. */

import {
	SystemClock,
	type Clock,
	type Timer,
} from "@codeeditorland/common/Target/Function/Clock.js";

const Value = {

	ParseWarnCount: 0,

	ParseWarnStart: -1,

	ParseWarnSuppressed: 0,

	/** Clock that schedules request timeouts and reconnects; tests may replace it. */
	clock: SystemClock as Clock,

	config: null as { port: number; secret: string } | null,

	dead: false,

	methods: new Map<number, string>(),

	nextID: 1,

	pending: new Map<number, (result: unknown, error?: string) => void>(),

	reconnectAttempts: 0,

	reconnectStart: 0,

	reconnectTimer: null as Timer | null,

	timers: new Map<number, Timer>(),

	ws: null as WebSocket | null,
};

export default Value;
