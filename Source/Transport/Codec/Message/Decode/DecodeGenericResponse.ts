/** Decode `Vine.GenericResponse`. */

import DecodeRPCError from "./DecodeRPCError.js";

import type GenericResponse from "../Type/GenericResponse.js";

import type RPCError from "../Type/RPCError.js";

import WalkFields from "../../Support/WalkFields.js";

export default (Bytes: Uint8Array): GenericResponse => {

	let RequestIdentifier = 0;

	let Result: Uint8Array = new Uint8Array(0);

	let Remote: RPCError | undefined;

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 2) Result = Value.slice();

			else if (Field === 3) Remote = DecodeRPCError(Value);
		},

		Varint(Field, Value) {
			if (Field === 1) RequestIdentifier = Number(Value);
		},
	});

	return Remote === undefined
		? { RequestIdentifier, Result }

		: { Error: Remote, RequestIdentifier, Result };
};
