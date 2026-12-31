/** Decode a Connect end-stream frame (or its raw JSON text) through the boundary runtime. */

import {
	DecodeBoundaryJSON,
	ExpectRecord,
	FailBoundary,
} from "@codeeditorland/common/Target/Function/Boundary.js";

import UnframeWithFlag from "../Frame/UnframeWithFlag.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

import DecodeText from "../Support/DecodeText.js";

import type ConnectEndStream from "./ConnectEndStream.js";

export default (Bytes: Uint8Array): ConnectEndStream => {
	let Body = Bytes;

	const FrameMessage = UnframeWithFlag(Bytes);

	if (
		FrameMessage !== undefined &&
		FrameMessage.Flag === gRPCFrameFlag.EndStream
	) {
		Body = FrameMessage.Body;
	}

	const Text = DecodeText(Body).trim();

	if (Text.length === 0) return {};

	const Decoded = DecodeBoundaryJSON(Text);

	if (!Decoded.Accept) {
		return FailBoundary(
			Decoded.Diagnostic.Body.Path,

			Decoded.Diagnostic.Body.Message,

			Decoded.Diagnostic.Body.Code,
		);
	}

	const Envelope = ExpectRecord(
		Decoded.Value,

		"ConnectEndStream",

		undefined,

		{
			UnknownFields: "Keep",
		},
	);

	if (Envelope["error"] === undefined) return {};

	const Failure = ExpectRecord(
		Envelope["error"],

		"ConnectEndStream.error",

		undefined,

		{ UnknownFields: "Keep" },
	);

	// Typed defaults for the optional Connect error fields, matching the prior
	// coercions: non-string code -> "unknown", non-array details -> [], non-string
	// message -> "".
	return {
		Error: {
			Code:
				typeof Failure["code"] === "string"
					? Failure["code"]
					: "unknown",

			Details: Array.isArray(Failure["details"])
				? (Failure["details"] as unknown[])
				: [],

			Message:
				typeof Failure["message"] === "string"
					? Failure["message"]
					: "",
		},
	};
};
