/** Encode one varint (wire type 0) field. */

import Concat from "./Concat.js";

import EncodeVarint from "../Varint/EncodeVarint.js";

export default (Field: number, Value: number | bigint): Uint8Array => {

	return Concat([EncodeVarint((Field << 3) | 0), EncodeVarint(Value)]);
};
