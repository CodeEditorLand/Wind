/**
 * Hard upper bound on any per-call RPC deadline (ms) for the Mist WebSocket
 * transport; local Wind policy, not a Vine mirror (Vine's default request
 * timeout is the generated Common transport default, 5,000 ms).
 */

const Value = 15_000;

export default Value;
