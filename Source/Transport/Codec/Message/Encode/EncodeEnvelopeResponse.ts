/** Encode an `Envelope` carrying a `GenericResponse` (field 3) and `ChannelId`. */

import EncodeEnvelope from "./EncodeEnvelope.js";

export default (
	Response: Uint8Array,

	ChannelId: number,
): Uint8Array => {

	return EncodeEnvelope({ ChannelId, Response });
};
