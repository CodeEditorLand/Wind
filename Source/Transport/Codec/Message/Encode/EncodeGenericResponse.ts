/** Encode `Vine.GenericResponse` (the optional error arm is written when supplied). */

import Concat from "../../Support/Concat.js";

import EncodeRPCError from "./EncodeRPCError.js";

import type GenericResponse from "../Type/GenericResponse.js";

import LengthField from "../../Support/LengthField.js";

import VarintField from "../../Support/VarintField.js";

export default (Response: GenericResponse): Uint8Array => {

	const Parts: Uint8Array[] = [
		VarintField(1, Response.RequestIdentifier),

		LengthField(2, Response.Result),
	];

	if (Response.Error !== undefined) {
		Parts.push(LengthField(3, EncodeRPCError(Response.Error)));
	}

	return Concat(Parts);
};
