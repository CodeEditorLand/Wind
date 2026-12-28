/** Encode `Vine.Envelope` with exactly one payload arm (the first supplied). */

import Concat from "../../Support/Concat.js";

import type Envelope from "../Type/Envelope.js";

import LengthField from "../../Support/LengthField.js";

import VarintField from "../../Support/VarintField.js";

export default (Message: Envelope): Uint8Array => {

	const Parts: Uint8Array[] = [];

	if (Message.Notification !== undefined) {
		Parts.push(LengthField(1, Message.Notification));
	} else if (Message.Request !== undefined) {
		Parts.push(LengthField(2, Message.Request));
	} else if (Message.Response !== undefined) {
		Parts.push(LengthField(3, Message.Response));
	} else if (Message.Cancel !== undefined) {
		Parts.push(LengthField(4, Message.Cancel));
	}

	if (Message.ChannelID !== 0) {
		Parts.push(VarintField(5, Message.ChannelID));
	}

	return Concat(Parts);
};
