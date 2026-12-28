/** Encode an `Envelope` carrying a `GenericResponse` (field 3) and `ChannelID`. */

import EncodeEnvelope from "./EncodeEnvelope.js";

export default (
	Response: Uint8Array,

	ChannelID: number,
): Uint8Array => {

	return EncodeEnvelope({ ChannelID, Response });
};
