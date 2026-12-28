/** Wrap one message in the gRPC 5-byte length-prefixed frame. */

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

import {
	GRPC_FRAME_HEADER_BYTES,
	GRPC_FRAME_LENGTH_OFFSET,
} from "@codeeditorland/common/Generated/TransportPolicy.js";

export default (
	Bytes: Uint8Array,

	Flag: number = gRPCFrameFlag.Message,
): Uint8Array => {

	const Out = new Uint8Array(GRPC_FRAME_HEADER_BYTES + Bytes.length);

	Out[0] = Flag;

	new DataView(Out.buffer, Out.byteOffset, Out.byteLength).setUint32(
		GRPC_FRAME_LENGTH_OFFSET,

		Bytes.length,

		false,
	);

	Out.set(Bytes, GRPC_FRAME_HEADER_BYTES);

	return Out;
};
