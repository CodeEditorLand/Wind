/** Encode UTF-8 text. */

import Encoder from "./Encoder.js";

export default (Value: string): Uint8Array => {

	return Encoder.encode(Value);
};
