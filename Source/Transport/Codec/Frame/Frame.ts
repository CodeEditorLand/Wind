/** Wrap one message in the gRPC 5-byte length-prefixed frame. */

import {
	gRPC_FRAME_HEADER_BYTES,
	gRPC_FRAME_LENGTH_OFFSET,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

export default (
	Bytes: Uint8Array,

	Flag: number = gRPCFrameFlag.Message,
): Uint8Array => {
	const Out = new Uint8Array(gRPC_FRAME_HEADER_BYTES + Bytes.length);

	const Length = Bytes.length;

	Out[0] = Flag;

	Out[gRPC_FRAME_LENGTH_OFFSET] = (Length >>> 24) & 0xff;

	Out[gRPC_FRAME_LENGTH_OFFSET + 1] = (Length >>> 16) & 0xff;

	Out[gRPC_FRAME_LENGTH_OFFSET + 2] = (Length >>> 8) & 0xff;

	Out[gRPC_FRAME_LENGTH_OFFSET + 3] = Length & 0xff;

	Out.set(Bytes, gRPC_FRAME_HEADER_BYTES);

	return Out;
};
