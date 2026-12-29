/** Encode one length-delimited (wire type 2) field. */

import EncodeVarint from "../Varint/EncodeVarint.js";

import Concat from "./Concat.js";

export default (Field: number, Value: Uint8Array): Uint8Array => {
	return Concat([
		EncodeVarint((Field << 3) | 2),

		EncodeVarint(Value.length),

		Value,
	]);
};
