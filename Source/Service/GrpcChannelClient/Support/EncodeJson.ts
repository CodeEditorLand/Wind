/** Encode one JSON parameter payload (`undefined` becomes `null`). */

import Encoder from "./Encoder.js";

export default (Value: unknown): Uint8Array => {
	const Text = Value === undefined ? "null" : JSON.stringify(Value);

	return Encoder.encode(Text ?? "null");
};
