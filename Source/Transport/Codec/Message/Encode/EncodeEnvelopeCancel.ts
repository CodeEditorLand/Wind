/** Encode an `Envelope` carrying a `CancelOperationRequest` (field 4). */

import EncodeEnvelope from "./EncodeEnvelope.js";

export default (
	Cancel: Uint8Array,

	ChannelID = 0,
): Uint8Array => {

	return EncodeEnvelope({ Cancel, ChannelID });
};
