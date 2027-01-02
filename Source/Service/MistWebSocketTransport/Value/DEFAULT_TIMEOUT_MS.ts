/**
 * Default per-call RPC deadline (ms) when `TimeoutMs` is omitted or invalid.
 *
 * Read from the generated Common transport policy default so the value is not
 * mirrored here.
 */

import { gRPC_DEFAULT_REQUEST_TIMEOUT_MILLISECONDS } from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

const Value = gRPC_DEFAULT_REQUEST_TIMEOUT_MILLISECONDS;

export default Value;
