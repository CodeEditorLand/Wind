/** Decode one JSON payload preserving `null`. */

import Decoder from "./Decoder.js";

export default (Bytes: Uint8Array): unknown => {

	const Text = Decoder.decode(Bytes).trim();

	if (Text.length === 0) return undefined;

	return JSON.parse(Text);
};
