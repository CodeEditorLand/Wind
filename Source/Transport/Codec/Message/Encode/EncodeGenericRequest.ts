/** Encode `Vine.GenericRequest` in one write pass. */

import EncodeText from "../../Support/EncodeText.js";

import Writer from "../../Support/Writer.js";

import type GenericRequest from "../Type/GenericRequest.js";

export default (Request: GenericRequest): Uint8Array => {
	const Out = new Writer();

	Out.WriteVarintField(1, Request.RequestIdentifier);

	Out.WriteLengthField(2, EncodeText(Request.Method));

	Out.WriteLengthField(3, Request.Parameter);

	return Out.Finish();
};
