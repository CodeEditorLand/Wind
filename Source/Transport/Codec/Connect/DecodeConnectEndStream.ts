/** Decode a Connect end-stream frame (or its raw JSON text). */

import type ConnectEndStream from "./ConnectEndStream.js";

import DecodeText from "../Support/DecodeText.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

import UnframeWithFlag from "../Frame/UnframeWithFlag.js";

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

	const Parsed = JSON.parse(Text) as {
		error?: { code?: unknown; message?: unknown; details?: unknown };
	};

	if (Parsed?.error === undefined) return {};

	return {
		Error: {
			Code:
				typeof Parsed.error.code === "string"
					? Parsed.error.code
					: "unknown",

			Details: Array.isArray(Parsed.error.details)

				? (Parsed.error.details as unknown[])

				: [],

			Message:
				typeof Parsed.error.message === "string"
					? Parsed.error.message
					: "",
		},
	};
};
