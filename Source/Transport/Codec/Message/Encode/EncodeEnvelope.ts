/** Encode `Vine.Envelope` with exactly one payload arm (the first supplied) in one write pass. */

import Writer from "../../Support/Writer.js";

import type Envelope from "../Type/Envelope.js";

export default (Message: Envelope): Uint8Array => {
	const Out = new Writer();

	if (Message.Notification !== undefined) {
		Out.WriteLengthField(1, Message.Notification);
	} else if (Message.Request !== undefined) {
		Out.WriteLengthField(2, Message.Request);
	} else if (Message.Response !== undefined) {
		Out.WriteLengthField(3, Message.Response);
	} else if (Message.Cancel !== undefined) {
		Out.WriteLengthField(4, Message.Cancel);
	}

	if (Message.ChannelID !== 0) {
		Out.WriteVarintField(5, Message.ChannelID);
	}

	return Out.Finish();
};
