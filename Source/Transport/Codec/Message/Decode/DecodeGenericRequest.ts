/** Decode `Vine.GenericRequest`. */

import DecodeText from "../../Support/DecodeText.js";

import type GenericRequest from "../Type/GenericRequest.js";

import WalkFields from "../../Support/WalkFields.js";

export default (Bytes: Uint8Array): GenericRequest => {

	let RequestIdentifier = 0;

	let Method = "";

	let Parameter: Uint8Array = new Uint8Array(0);

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 2) Method = DecodeText(Value);

			else if (Field === 3) Parameter = Value.slice();
		},

		Varint(Field, Value) {
			if (Field === 1) RequestIdentifier = Number(Value);
		},
	});

	return { Method, Parameter, RequestIdentifier };
};
