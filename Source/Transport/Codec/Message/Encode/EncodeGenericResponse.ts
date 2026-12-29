/** Encode `Vine.GenericResponse` in one write pass (the optional error arm is written when supplied). */

import Writer from "../../Support/Writer.js";

import type GenericResponse from "../Type/GenericResponse.js";

import EncodeRPCError from "./EncodeRPCError.js";

export default (Response: GenericResponse): Uint8Array => {
	const Out = new Writer();

	Out.WriteVarintField(1, Response.RequestIdentifier);

	Out.WriteLengthField(2, Response.Result);

	if (Response.Error !== undefined) {
		Out.WriteLengthField(3, EncodeRPCError(Response.Error));
	}

	return Out.Finish();
};
