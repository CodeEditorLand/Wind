/** Reconnect delays in milliseconds, indexed by attempt count. */

const Value = [100, 200, 400, 1_000, 2_000, 5_000] as const;

export default Value;
