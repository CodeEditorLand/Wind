/** Encode one length-delimited (wire type 2) field. */

import Concat from "./Concat.js";

import EncodeVarint from "../Varint/EncodeVarint.js";

export default (Field: number, Value: Uint8Array): Uint8Array => {

	return Concat([
		EncodeVarint((Field << 3) | 2),

		EncodeVarint(Value.length),

		Value,
	]);
};
