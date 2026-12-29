/** Split every complete frame from a stream buffer into messages, trailers and end-stream frames. */

import {
	gRPC_FRAME_HEADER_BYTES,
	gRPC_FRAME_LENGTH_OFFSET,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

import type DrainedFrames from "./DrainedFrames.js";

export default (Source: Uint8Array): DrainedFrames => {
	const Messages: Uint8Array[] = [];

	const Trailers: Uint8Array[] = [];

	const EndStream: Uint8Array[] = [];

	let Offset = 0;

	while (Source.length - Offset >= gRPC_FRAME_HEADER_BYTES) {
		const Flag = Source[Offset]!;

		const Length =
			((Source[Offset + gRPC_FRAME_LENGTH_OFFSET]! << 24) |
				(Source[Offset + gRPC_FRAME_LENGTH_OFFSET + 1]! << 16) |
				(Source[Offset + gRPC_FRAME_LENGTH_OFFSET + 2]! << 8) |
				Source[Offset + gRPC_FRAME_LENGTH_OFFSET + 3]!) >>>
			0;

		if (Source.length - Offset < gRPC_FRAME_HEADER_BYTES + Length) break;

		const Body = Source.subarray(
			Offset + gRPC_FRAME_HEADER_BYTES,

			Offset + gRPC_FRAME_HEADER_BYTES + Length,
		);

		if (Flag === gRPCFrameFlag.Message) Messages.push(Body);
		else if (Flag === gRPCFrameFlag.Trailers) Trailers.push(Body);
		else if (Flag === gRPCFrameFlag.EndStream) EndStream.push(Body);

		Offset += gRPC_FRAME_HEADER_BYTES + Length;
	}

	return {
		EndStream,

		Messages,

		Rest: Source.subarray(Offset),

		Trailers,
	};
};
