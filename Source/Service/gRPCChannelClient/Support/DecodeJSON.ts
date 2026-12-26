/** Decode one JSON payload (`""` and `"null"` become `undefined`). */

import Decoder from "./Decoder.js";

export default <T>(Bytes: Uint8Array): T => {

	const Text = Decoder.decode(Bytes).trim();

	if (Text.length === 0 || Text === "null") return undefined as T;

	return JSON.parse(Text) as T;
};
