/**
 * # Wind/Source/Service/MistWebSocketTransport.ts: WebSocket RPC transport to Mist with per-call deadlines and reconnect backoff.
 *
 * @module Service/MistWebSocketTransport
 *
 * ## Contract
 *
 * - `Initialize(port, secret)` connects once to `ws://127.0.0.1:<port>/?secret=<secret>` with `<secret>` also sent as the WebSocket subprotocol; later calls are ignored.
 * - `IsAvailable()` is true only when the socket is open and the transport has not been declared dead.
 * - `invoke(method, params, TimeoutMs?)` sends `{ id, method, params }` and rejects with `MistTimeoutError` when the reply misses the deadline; the deadline defaults to `DEFAULT_TIMEOUT_MS` (5000 ms), is clamped to `MAX_TIMEOUT_MS` (15000 ms), and an invalid value logs a warning and falls back to the default.
 * - `notify(method, params)` sends `{ id: null, method, params }` and ignores send errors.
 * - A closed socket drains pending calls with an error and reconnects after `_BackoffSteps` delays (100 ms to 5000 ms); after 30 s of failed attempts the transport is marked dead and pending calls are drained.
 *
 * ## Limits
 *
 * - A malformed reply frame is dropped and warned at most `_ParseWarnLimit` (5) times per `_ParseWarnWindowMs` (10 s); the waiting call still times out rather than failing immediately.
 * - `invoke` rejects with a plain `Error` when the socket is not open.
 * - A closed socket always reconnects until the 30 s dead threshold; `ResetTransport()` is the only way to restart after that.
 */

/** Open socket, or `null` before connect and after close. */
let _ws: WebSocket | null = null;

/** Connection target captured by `Initialize`. */
let _config: { port: number; secret: string } | null = null;

/** Resolve/reject callbacks of in-flight requests, keyed by request id. */
const _pending = new Map<number, (result: unknown, error?: string) => void>();

/** Method name per in-flight id, so a malformed reply can name its own call. */
const _methods = new Map<number, string>();

// --- Rate-limited malformed-reply warnings (D16-I3) -------------------------
/** Length of the malformed-reply warning window in milliseconds. */
const _ParseWarnWindowMs = 10_000;

/** Maximum malformed-reply warnings emitted per window. */
const _ParseWarnLimit = 5;

/** Start timestamp of the current warning window. */
let _ParseWarnStart = 0;

/** Warnings emitted in the current window. */
let _ParseWarnCount = 0;

/** Warnings suppressed since the last window reset. */
let _ParseWarnSuppressed = 0;

/** Best-effort id recovery from a raw frame that failed `JSON.parse`. */
function _ExtractID(Raw: unknown): number | null {

	if (typeof Raw !== "string") return null;

	const Match = /"id"\s*:\s*(-?\d+)/.exec(Raw);

	if (!Match) return null;

	const Id = Number(Match[1]);

	return Number.isFinite(Id) ? Id : null;
}

/**
 * Warn about a malformed reply, at most `_ParseWarnLimit` times per window.
 * Degrades silently if logging is unavailable; never throws or reconnects.
 */
function _WarnMalformedReply(
	Raw: unknown,

	Method?: string,

	Id?: number | null,
): void {

	const Now = Date.now();

	if (Now - _ParseWarnStart >= _ParseWarnWindowMs) {
		if (_ParseWarnSuppressed > 0) {
			try {
				console.warn(
					`[MistWS] suppressed ${_ParseWarnSuppressed} malformed reply warning(s)`,
				);
			} catch (_LoggingError) {}

			_ParseWarnSuppressed = 0;
		}

		_ParseWarnStart = Now;

		_ParseWarnCount = 0;
	}

	_ParseWarnCount++;

	if (_ParseWarnCount > _ParseWarnLimit) {
		_ParseWarnSuppressed++;

		return;
	}

	const MethodLabel = Method ?? "unknown";

	const IDLabel = Id === undefined || Id === null ? "unknown" : String(Id);

	const Preview =
		typeof Raw === "string" ? Raw.slice(0, 256) : "<non-string frame>";

	try {
		console.warn(
			`[MistWS] malformed reply dropped: method=${MethodLabel} id=${IDLabel} preview=${Preview}`,
		);
	} catch (_LoggingError) {}
}

/** Per-call deadline handles, keyed by the same request id as `_pending`. */
const _timers = new Map<number, ReturnType<typeof setTimeout>>();

/** Next request id handed to `invoke`. */
let _nextID = 1;

/** True once the transport has exhausted its 30 s reconnect window. */
let _dead = false;

/** Reconnect attempts made in the current window. */
let _reconnectAttempts = 0;

/** Start timestamp of the current reconnect window. */
let _reconnectStart = 0;

/** Pending reconnect timer, or `null` when none is scheduled. */
let _reconnectTimer: ReturnType<typeof setTimeout> | null = null;

/** Elapsed time after which a reconnect loop is declared dead. */
const _DeadAfterMs = 30_000;

/** Default per-call RPC deadline (ms) when `TimeoutMs` is omitted or invalid. */
const DEFAULT_TIMEOUT_MS = 5_000;

/** Hard upper bound on any per-call RPC deadline (ms); mirrors Vine's DefaultRequestTimeoutMs. */
const MAX_TIMEOUT_MS = 15_000;

/** Reconnect delays in milliseconds, indexed by attempt count. */
const _BackoffSteps = [100, 200, 400, 1_000, 2_000, 5_000] as const;

/** Record a performance mark, ignoring hosts without `performance`. */
const _Trace = (Tag: string, Message: string): void => {

	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
};

/** Backoff delay for the current reconnect attempt, clamped to the last step. */
function _BackoffMs(): number {

	const Index = Math.min(_reconnectAttempts, _BackoffSteps.length - 1);

	return _BackoffSteps[Index]!;
}

/** A per-call RPC deadline elapsed with no reply from the peer. */
export class MistTimeoutError extends Error {

	/** Method name of the timed-out request. */
	readonly Method: string;

	/** Request id of the timed-out call. */
	readonly Id: number;

	/** Effective deadline that elapsed, in milliseconds. */
	readonly TimeoutMs: number;

	constructor(Method: string, Id: number, TimeoutMs: number) {
		super(
			`MistWS: RPC '${Method}' (id ${Id}) timed out after ${TimeoutMs}ms`,
		);

		this.name = "MistTimeoutError";

		this.Method = Method;

		this.Id = Id;

		this.TimeoutMs = TimeoutMs;
	}
}

/** Resolve the effective deadline, degrading invalid inputs to the documented default. */
function _ResolveTimeoutMs(TimeoutMs: number | undefined): number {

	if (TimeoutMs === undefined) return DEFAULT_TIMEOUT_MS;

	if (
		typeof TimeoutMs !== "number" ||
		!Number.isFinite(TimeoutMs) ||
		TimeoutMs <= 0
	) {
		console.warn(
			`[MistWS] invalid TimeoutMs (${String(TimeoutMs)}); using default ${DEFAULT_TIMEOUT_MS}ms`,
		);

		return DEFAULT_TIMEOUT_MS;
	}

	if (TimeoutMs > MAX_TIMEOUT_MS) {
		console.warn(
			`[MistWS] TimeoutMs ${TimeoutMs}ms exceeds ceiling ${MAX_TIMEOUT_MS}ms; clamping`,
		);

		return MAX_TIMEOUT_MS;
	}

	return TimeoutMs;
}

/** Clear and forget the deadline handle for one request, if any. */
function _ClearTimer(Id: number): void {

	const Timer = _timers.get(Id);

	if (Timer !== undefined) {
		clearTimeout(Timer);

		_timers.delete(Id);
	}
}

/** Fail every pending call with `Reason`, clearing its timer and method record. */
function _DrainPending(Reason: string): void {

	if (_pending.size > 0)

		console.warn(
			`[MistWS] draining ${_pending.size} pending call(s): ${Reason}`,
		);

	for (const Id of [..._pending.keys()]) {
		_ClearTimer(Id);

		_methods.delete(Id);
	}

	for (const MethodName of _pending.values()) MethodName(undefined, Reason);

	_pending.clear();
}

/** Open one WebSocket connection and wire its message, close and error handlers. */
function _Connect(): void {

	if (!_config || _dead) return;

	const { port, secret } = _config;

	const URLString = `ws://127.0.0.1:${port}/?secret=${encodeURIComponent(secret)}`;

	try {
		const Ws = new WebSocket(URLString, [secret]);

		Ws.onopen = () => {
			_ws = Ws;

			_reconnectAttempts = 0;

			_Trace("mist-ws", "connected");
		};

		Ws.onmessage = (Ev: MessageEvent<string>) => {
			const Raw = Ev.data;

			let Envelope: {
				id?: number;

				result?: unknown;

				error?: string;
			};

			try {
				Envelope = JSON.parse(Raw) as {
					id?: number;

					result?: unknown;

					error?: string;
				};
			} catch (_ParseError) {
				// Malformed reply: never silent, but rate-limited against a flood.
				const Id = _ExtractID(Raw);

				_WarnMalformedReply(
					Raw,

					Id === null ? undefined : _methods.get(Id),

					Id,
				);

				return;
			}

			let DispatchID: number | null = null;

			let DispatchMethod: string | undefined = undefined;

			try {
				DispatchID = Envelope.id ?? null;

				if (DispatchID === null) return;

				const MethodName = _pending.get(DispatchID);

				if (!MethodName) return;

				DispatchMethod = _methods.get(DispatchID);

				_pending.delete(DispatchID);

				_methods.delete(DispatchID);

				_ClearTimer(DispatchID);

				if (Envelope.error !== undefined)

					MethodName(undefined, String(Envelope.error));

				else MethodName(Envelope.result ?? null);
			} catch (_DispatchError) {
				// A dispatch/callback fault keeps the socket alive; warn, no reconnect.
				_WarnMalformedReply(Raw, DispatchMethod, DispatchID);
			}
		};

		Ws.onclose = () => {
			_ws = null;

			_DrainPending("WebSocket connection closed");

			_ScheduleReconnect();
		};

		Ws.onerror = () => {};
	} catch {
		_ScheduleReconnect();
	}
}

/** Schedule the next reconnect, or mark the transport dead after `_DeadAfterMs`. */
function _ScheduleReconnect(): void {

	if (_dead || !_config) return;

	if (_reconnectAttempts === 0) _reconnectStart = Date.now();

	_reconnectAttempts++;

	if (Date.now() - _reconnectStart >= _DeadAfterMs) {
		_dead = true;

		_DrainPending("MistWS dead after 30s of failed reconnect");

		return;
	}

	_reconnectTimer = setTimeout(_Connect, _BackoffMs());
}

/** Set the connection target and open the first connection; ignored after the first call. */
export function Initialize(port: number, secret: string): void {

	if (_config) return;

	_config = { port, secret };

	_dead = false;

	_reconnectAttempts = 0;

	_Connect();
}

/** Clear the reconnect timer and dead flag, then reconnect to the configured target. */
export function ResetTransport(): void {

	if (!_config) return;

	if (_reconnectTimer !== null) {
		clearTimeout(_reconnectTimer);

		_reconnectTimer = null;
	}

	_dead = false;

	_reconnectAttempts = 0;

	_reconnectStart = 0;

	_Connect();
}

/** True when the transport is not dead and its socket is open. */
export function IsAvailable(): boolean {

	return !_dead && _ws !== null && _ws.readyState === WebSocket.OPEN;
}

/** Send one RPC and resolve with the peer's reply, or reject on timeout or send failure. */
export function invoke(
	method: string,

	params: unknown[],

	TimeoutMs?: number,
): Promise<unknown> {

	return new Promise((Resolve, Reject) => {
		if (!IsAvailable() || !_ws) {
			console.warn(
				`[MistWS] invoke dropped: not connected (method=${method})`,
			);

			Reject(new Error("MistWS: not connected"));

			return;
		}

		const Id = _nextID++;

		const EffectiveTimeoutMs = _ResolveTimeoutMs(TimeoutMs);

		const Timer = setTimeout(() => {
			if (!_pending.has(Id)) return;

			_pending.delete(Id);

			_methods.delete(Id);

			_timers.delete(Id);

			console.warn(
				`[MistWS] RPC timed out: method=${method} id=${Id} timeoutMs=${EffectiveTimeoutMs}`,
			);

			Reject(new MistTimeoutError(method, Id, EffectiveTimeoutMs));
		}, EffectiveTimeoutMs);

		_pending.set(Id, (Result, Err) => {
			_ClearTimer(Id);

			if (Err !== undefined) Reject(new Error(Err));

			else Resolve(Result);
		});

		_methods.set(Id, method);

		_timers.set(Id, Timer);

		try {
			_ws.send(JSON.stringify({ id: Id, method, params }));
		} catch (E) {
			_pending.delete(Id);

			_methods.delete(Id);

			_ClearTimer(Id);

			Reject(E instanceof Error ? E : new Error(String(E)));
		}
	});
}

/** Send a notification with a `null` id and ignore send failures. */
export function notify(method: string, params: unknown[]): void {

	if (!IsAvailable() || !_ws) return;

	try {
		_ws.send(JSON.stringify({ id: null, method, params }));
	} catch {}
}
