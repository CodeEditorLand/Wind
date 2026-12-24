/** Decode `Vine.GenericNotification`. */

import DecodeText from "../../Support/DecodeText.js";
import type GenericNotification from "../Type/GenericNotification.js";
import WalkFields from "../../Support/WalkFields.js";

export default (
	Bytes: Uint8Array,
): GenericNotification => {
	let Method = "";

	let Parameter: Uint8Array = new Uint8Array(0);

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 1) Method = DecodeText(Value);
			else if (Field === 2) Parameter = Value.slice();
		},

		Varint() {},
	});

	return { Method, Parameter };
};
