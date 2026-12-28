/** Decode `Vine.RPCError`. */

import DecodeText from "../../Support/DecodeText.js";

import type RPCError from "../Type/RPCError.js";

import WalkFields from "../../Support/WalkFields.js";

export default (Bytes: Uint8Array): RPCError => {

	let Code = 0;

	let Message = "";

	let Data: Uint8Array = new Uint8Array(0);

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 2) Message = DecodeText(Value);

			else if (Field === 3) Data = Value.slice();
		},

		Varint(Field, Value) {
			if (Field === 1) Code = Number(BigInt.asIntN(32, Value));
		},
	});

	return { Code, Data, Message };
};
