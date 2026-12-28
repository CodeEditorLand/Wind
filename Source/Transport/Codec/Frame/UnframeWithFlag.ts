/** Extract the first frame (flag + body) from a gRPC frame stream. */

import type FramedMessage from "./FramedMessage.js";

import {
	GRPC_FRAME_HEADER_BYTES,
	GRPC_FRAME_LENGTH_OFFSET,
} from "@codeeditorland/common/Generated/TransportPolicy.js";

export default (Bytes: Uint8Array): FramedMessage | undefined => {

	if (Bytes.length < GRPC_FRAME_HEADER_BYTES) return undefined;

	const Flag = Bytes[0]!;

	const Length = new DataView(
		Bytes.buffer,

		Bytes.byteOffset,

		Bytes.byteLength,
	).getUint32(GRPC_FRAME_LENGTH_OFFSET, false);

	if (Bytes.length < GRPC_FRAME_HEADER_BYTES + Length) return undefined;

	return {
		Body: Bytes.subarray(
			GRPC_FRAME_HEADER_BYTES,

			GRPC_FRAME_HEADER_BYTES + Length,
		),

		Flag,
	};
};
