/** Extract the first frame (flag + body) from a gRPC frame stream. */

import {
	gRPC_FRAME_HEADER_BYTES,
	gRPC_FRAME_LENGTH_OFFSET,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import type FramedMessage from "./FramedMessage.js";

export default (Bytes: Uint8Array): FramedMessage | undefined => {
	if (Bytes.length < gRPC_FRAME_HEADER_BYTES) return undefined;

	const Flag = Bytes[0]!;

	const Length =
		((Bytes[gRPC_FRAME_LENGTH_OFFSET]! << 24) |
			(Bytes[gRPC_FRAME_LENGTH_OFFSET + 1]! << 16) |
			(Bytes[gRPC_FRAME_LENGTH_OFFSET + 2]! << 8) |
			Bytes[gRPC_FRAME_LENGTH_OFFSET + 3]!) >>>
		0;

	if (Bytes.length < gRPC_FRAME_HEADER_BYTES + Length) return undefined;

	return {
		Body: Bytes.subarray(
			gRPC_FRAME_HEADER_BYTES,

			gRPC_FRAME_HEADER_BYTES + Length,
		),

		Flag,
	};
};
