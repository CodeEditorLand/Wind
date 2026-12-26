/** Split every complete frame from a stream buffer into messages, trailers and end-stream frames. */

import type DrainedFrames from "./DrainedFrames.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

export default (Source: Uint8Array): DrainedFrames => {

	const Messages: Uint8Array[] = [];

	const Trailers: Uint8Array[] = [];

	const EndStream: Uint8Array[] = [];

	let Offset = 0;

	while (Source.length - Offset >= 5) {
		const View = new DataView(
			Source.buffer,

			Source.byteOffset + Offset,

			Source.byteLength - Offset,
		);

		const Flag = Source[Offset]!;

		const Length = View.getUint32(1, false);

		if (Source.length - Offset < 5 + Length) break;

		const Body = Source.subarray(Offset + 5, Offset + 5 + Length);

		if (Flag === gRPCFrameFlag.Message) Messages.push(Body);

		else if (Flag === gRPCFrameFlag.Trailers) Trailers.push(Body);

		else if (Flag === gRPCFrameFlag.EndStream) EndStream.push(Body);

		Offset += 5 + Length;
	}

	return {
		EndStream,

		Messages,

		Rest: Source.subarray(Offset),

		Trailers,
	};
};
