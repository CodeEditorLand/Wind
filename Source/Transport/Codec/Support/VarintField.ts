/** Encode one varint (wire type 0) field. */

import EncodeVarint from "../Varint/EncodeVarint.js";

import Concat from "./Concat.js";

export default (Field: number, Value: number | bigint): Uint8Array => {
	return Concat([EncodeVarint((Field << 3) | 0), EncodeVarint(Value)]);
};
