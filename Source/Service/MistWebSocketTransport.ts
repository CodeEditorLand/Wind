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
 * - A closed socket drains pending calls with an error and reconnects after `_BackoffSteps` delays (the shared Common Mist base/cap schedule, 100 ms to 5000 ms); after 30 s of failed attempts the transport is marked dead and pending calls are drained.
 *
 * ## Limits
 *
 * - A malformed reply frame is dropped and warned at most `_ParseWarnLimit` (5) times per `_ParseWarnWindowMs` (10 s); the waiting call still times out rather than failing immediately.
 * - `invoke` rejects with a plain `Error` when the socket is not open.
 * - A closed socket always reconnects until the 30 s dead threshold; `ResetTransport()` is the only way to restart after that.
 */

export * from "./MistWebSocketTransport/Error.js";

export * from "./MistWebSocketTransport/Function.js";
