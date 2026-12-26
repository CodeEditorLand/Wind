/** Decode UTF-8 text. */

import Decoder from "./Decoder.js";

export default (Value: Uint8Array): string => {

	return Decoder.decode(Value);
};
