/** Encode `Vine.CancelOperationRequest` in one write pass. */

import Writer from "../../Support/Writer.js";

import type CancelOperationRequest from "../Type/CancelOperationRequest.js";

export default (Request: CancelOperationRequest): Uint8Array => {
	const Out = new Writer(12);

	Out.WriteVarintField(1, Request.RequestIdentifierToCancel);

	return Out.Finish();
};
