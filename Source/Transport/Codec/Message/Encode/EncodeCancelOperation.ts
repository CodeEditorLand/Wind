/** Encode `Vine.CancelOperationRequest`. */

import type CancelOperationRequest from "../Type/CancelOperationRequest.js";
import VarintField from "../../Support/VarintField.js";

export default (
	Request: CancelOperationRequest,
): Uint8Array => {
	return VarintField(1, Request.RequestIdentifierToCancel);
};
