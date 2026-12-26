/** Encode one JSON parameter payload (`undefined` becomes `null`). */

import Encoder from "./Encoder.js";

export default (Value: unknown): Uint8Array => {

	return Encoder.encode(
		(Value === undefined ? "null" : JSON.stringify(Value)) ?? "null",
	);
};
