/** Decode a gRPC-Web trailer frame (or its raw header text). */

import DecodegRPCMessage from "./DecodegRPCMessage.js";

import DecodeText from "../Support/DecodeText.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

import gRPCStatus from "../Status/gRPCStatus.js";

import type gRPCWebTrailers from "./gRPCWebTrailers.js";

import ParseTrailerText from "./ParseTrailerText.js";

import UnframeWithFlag from "../Frame/UnframeWithFlag.js";

export default (Bytes: Uint8Array): gRPCWebTrailers => {

	let Body = Bytes;

	const FrameMessage = UnframeWithFlag(Bytes);

	if (
		FrameMessage !== undefined &&
		FrameMessage.Flag === gRPCFrameFlag.Trailers
	) {
		Body = FrameMessage.Body;
	}

	const Headers = ParseTrailerText(DecodeText(Body));

	const Status =
		Headers["grpc-status"] !== undefined
			? Number(Headers["grpc-status"])

			: gRPCStatus.Unknown;

	return {
		Message: DecodegRPCMessage(Headers["grpc-message"]),

		Status: Number.isFinite(Status) ? Status : gRPCStatus.Unknown,
	};
};
