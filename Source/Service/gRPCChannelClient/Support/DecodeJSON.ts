/** Decode one JSON payload through the shared boundary runtime (`""` and `"null"` become `undefined`). */

import {
	DecodeBoundaryJSON,
	FailBoundary,
} from "@codeeditorland/common/Target/Function/Boundary.js";

import Decoder from "../../../Transport/Codec/Support/Decoder.js";

export default <T>(Bytes: Uint8Array): T => {
	const Text = Decoder.decode(Bytes).trim();

	if (Text.length === 0 || Text === "null") return undefined as T;

	const Decoded = DecodeBoundaryJSON(Text);

	if (!Decoded.Accept) {
		return FailBoundary(
			Decoded.Diagnostic.Body.Path,

			Decoded.Diagnostic.Body.Message,

			Decoded.Diagnostic.Body.Code,
		);
	}

	return Decoded.Value as T;
};
