/** Mint one per-connection channel id through the shared salted-correlation owner. */

import { CreateCorrelationIDMint } from "@codeeditorland/common/Target/Function/Identity.js";

const NextgRPCConnectionID = CreateCorrelationIDMint("wind-grpc");

export default NextgRPCConnectionID;
