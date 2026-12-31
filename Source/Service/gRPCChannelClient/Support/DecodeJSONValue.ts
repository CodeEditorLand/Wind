/** Decode one JSON payload through the shared boundary runtime, preserving `null`. */

import {
	DecodeBoundaryJSON,
	FailBoundary,
} from "@codeeditorland/common/Target/Function/Boundary.js";

import Decoder from "../../../Transport/Codec/Support/Decoder.js";

export default (Bytes: Uint8Array): unknown => {
	const Text = Decoder.decode(Bytes).trim();

	if (Text.length === 0) return undefined;

	const Decoded = DecodeBoundaryJSON(Text);

	if (!Decoded.Accept) {
		return FailBoundary(
			Decoded.Diagnostic.Body.Path,

			Decoded.Diagnostic.Body.Message,

			Decoded.Diagnostic.Body.Code,
		);
	}

	return Decoded.Value;
};
