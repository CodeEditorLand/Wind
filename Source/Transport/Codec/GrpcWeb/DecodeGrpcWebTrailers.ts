/** Decode a gRPC-Web trailer frame (or its raw header text). */

import DecodeGrpcMessage from "./DecodeGrpcMessage.js";

import DecodeText from "../Support/DecodeText.js";

import GrpcFrameFlag from "../Status/GrpcFrameFlag.js";

import GrpcStatus from "../Status/GrpcStatus.js";

import type GrpcWebTrailers from "./GrpcWebTrailers.js";

import ParseTrailerText from "./ParseTrailerText.js";

import UnframeWithFlag from "../Frame/UnframeWithFlag.js";

export default (Bytes: Uint8Array): GrpcWebTrailers => {
	let Body = Bytes;

	const FrameMessage = UnframeWithFlag(Bytes);

	if (
		FrameMessage !== undefined &&
		FrameMessage.Flag === GrpcFrameFlag.Trailers
	) {
		Body = FrameMessage.Body;
	}

	const Headers = ParseTrailerText(DecodeText(Body));

	const Status =
		Headers["grpc-status"] !== undefined
			? Number(Headers["grpc-status"])
			: GrpcStatus.Unknown;

	return {
		Message: DecodeGrpcMessage(Headers["grpc-message"]),

		Status: Number.isFinite(Status) ? Status : GrpcStatus.Unknown,
	};
};
