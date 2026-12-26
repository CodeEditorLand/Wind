/** Wrap one message in the gRPC 5-byte length-prefixed frame. */

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

export default (
	Bytes: Uint8Array,

	Flag: number = gRPCFrameFlag.Message,
): Uint8Array => {

	const Out = new Uint8Array(5 + Bytes.length);

	Out[0] = Flag;

	new DataView(Out.buffer, Out.byteOffset, Out.byteLength).setUint32(
		1,

		Bytes.length,

		false,
	);

	Out.set(Bytes, 5);

	return Out;
};
