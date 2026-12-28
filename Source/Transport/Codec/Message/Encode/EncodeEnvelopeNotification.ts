/** Encode an `Envelope` carrying a `GenericNotification` (field 1). */

import EncodeEnvelope from "./EncodeEnvelope.js";

export default (
	Notification: Uint8Array,

	ChannelID = 0,
): Uint8Array => {

	return EncodeEnvelope({ ChannelID, Notification });
};
