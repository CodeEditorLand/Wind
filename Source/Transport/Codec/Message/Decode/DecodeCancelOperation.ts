/** Decode `Vine.CancelOperationRequest`. */

import type CancelOperationRequest from "../Type/CancelOperationRequest.js";
import WalkFields from "../../Support/WalkFields.js";

export default (
	Bytes: Uint8Array,
): CancelOperationRequest => {
	let RequestIdentifierToCancel = 0;

	WalkFields(Bytes, {
		Bytes() {},

		Varint(Field, Value) {
			if (Field === 1) RequestIdentifierToCancel = Number(Value);
		},
	});

	return { RequestIdentifierToCancel };
};
