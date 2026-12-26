/** Decode `Vine.Envelope` into its raw arm bytes and `ChannelId`. */

import type Envelope from "../Type/Envelope.js";

import WalkFields from "../../Support/WalkFields.js";

export default (Bytes: Uint8Array): Envelope => {

	let Notification: Uint8Array | undefined;

	let Request: Uint8Array | undefined;

	let Response: Uint8Array | undefined;

	let Cancel: Uint8Array | undefined;

	let ChannelId = 0;

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 1) Notification = Value.slice();

			else if (Field === 2) Request = Value.slice();

			else if (Field === 3) Response = Value.slice();

			else if (Field === 4) Cancel = Value.slice();
		},

		Varint(Field, Value) {
			if (Field === 5) ChannelId = Number(Value);
		},
	});

	const Out: {
		Notification?: Uint8Array;

		Request?: Uint8Array;

		Response?: Uint8Array;

		Cancel?: Uint8Array;

		ChannelId: number;
	} = { ChannelId };

	if (Notification !== undefined) Out.Notification = Notification;

	if (Request !== undefined) Out.Request = Request;

	if (Response !== undefined) Out.Response = Response;

	if (Cancel !== undefined) Out.Cancel = Cancel;

	return Out;
};
