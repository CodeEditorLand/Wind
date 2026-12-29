/** Encode one unsigned proto3 varint (negative numbers as 64-bit two's complement). */

import Writer from "../Support/Writer.js";

export default (Value: number | bigint): Uint8Array => {
	const Out = new Writer(10);

	Out.WriteVarint(Value);

	return Out.Finish();
};
