/** Split every complete frame from a stream buffer into messages, trailers and end-stream frames. */

import type DrainedFrames from "./DrainedFrames.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

import {
	GRPC_FRAME_HEADER_BYTES,
	GRPC_FRAME_LENGTH_OFFSET,
} from "@codeeditorland/common/Generated/TransportPolicy.js";

export default (Source: Uint8Array): DrainedFrames => {

	const Messages: Uint8Array[] = [];

	const Trailers: Uint8Array[] = [];

	const EndStream: Uint8Array[] = [];

	let Offset = 0;

	while (Source.length - Offset >= GRPC_FRAME_HEADER_BYTES) {
		const View = new DataView(
			Source.buffer,

			Source.byteOffset + Offset,

			Source.byteLength - Offset,
		);

		const Flag = Source[Offset]!;

		const Length = View.getUint32(GRPC_FRAME_LENGTH_OFFSET, false);

		if (Source.length - Offset < GRPC_FRAME_HEADER_BYTES + Length) break;

		const Body = Source.subarray(
			Offset + GRPC_FRAME_HEADER_BYTES,

			Offset + GRPC_FRAME_HEADER_BYTES + Length,
		);

		if (Flag === gRPCFrameFlag.Message) Messages.push(Body);

		else if (Flag === gRPCFrameFlag.Trailers) Trailers.push(Body);

		else if (Flag === gRPCFrameFlag.EndStream) EndStream.push(Body);

		Offset += GRPC_FRAME_HEADER_BYTES + Length;
	}

	return {
		EndStream,

		Messages,

		Rest: Source.subarray(Offset),

		Trailers,
	};
};
