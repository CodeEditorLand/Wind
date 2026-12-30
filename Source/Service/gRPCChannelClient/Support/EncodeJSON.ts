/** Encode one JSON parameter payload (`undefined` becomes `null`). */

import { EncodeBoundaryJSON } from "@codeeditorland/common/Target/Function/Boundary.js";

import Encoder from "../../../Transport/Codec/Support/Encoder.js";

export default (Value: unknown): Uint8Array => {
	return Encoder.encode(
		EncodeBoundaryJSON(Value === undefined ? null : Value),
	);
};
