/** Encode `Vine.CancelOperationRequest`. */

import VarintField from "../../Support/VarintField.js";

import type CancelOperationRequest from "../Type/CancelOperationRequest.js";

export default (Request: CancelOperationRequest): Uint8Array => {
	return VarintField(1, Request.RequestIdentifierToCancel);
};
