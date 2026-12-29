/** Encode `Vine.GenericNotification` in one write pass. */

import EncodeText from "../../Support/EncodeText.js";

import Writer from "../../Support/Writer.js";

import type GenericNotification from "../Type/GenericNotification.js";

export default (Notification: GenericNotification): Uint8Array => {
	const Out = new Writer();

	Out.WriteLengthField(1, EncodeText(Notification.Method));

	Out.WriteLengthField(2, Notification.Parameter);

	return Out.Finish();
};
