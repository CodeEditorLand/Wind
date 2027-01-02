/**
 * Reconnect delays in milliseconds, indexed by attempt count.
 *
 * Projected from the shared Common transport-policy Mist reconnect base/cap
 * schedule; the transport's 30 s dead threshold remains explicit in
 * `_DeadAfterMs`.
 */

import { MIST_RECONNECT_BACKOFF_STEPS_MILLISECONDS } from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

const Value = MIST_RECONNECT_BACKOFF_STEPS_MILLISECONDS;

export default Value;
