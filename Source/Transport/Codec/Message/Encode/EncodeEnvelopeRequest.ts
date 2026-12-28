/** Encode an `Envelope` carrying a `GenericRequest` (field 2). */

import EncodeEnvelope from "./EncodeEnvelope.js";

export default (
	Request: Uint8Array,

	ChannelID = 0,
): Uint8Array => {

	return EncodeEnvelope({ ChannelID, Request });
};
