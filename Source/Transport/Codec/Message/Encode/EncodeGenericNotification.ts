/** Encode `Vine.GenericNotification`. */

import Concat from "../../Support/Concat.js";
import EncodeText from "../../Support/EncodeText.js";
import type GenericNotification from "../Type/GenericNotification.js";
import LengthField from "../../Support/LengthField.js";

export default (
	Notification: GenericNotification,
): Uint8Array => {
	return Concat([
		LengthField(1, EncodeText(Notification.Method)),

		LengthField(2, Notification.Parameter),
	]);
};
