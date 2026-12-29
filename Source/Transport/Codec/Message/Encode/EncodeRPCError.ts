/** Encode `Vine.RPCError` in one write pass. */

import EncodeText from "../../Support/EncodeText.js";

import Writer from "../../Support/Writer.js";

import type RPCError from "../Type/RPCError.js";

export default (Error: RPCError): Uint8Array => {
	const Out = new Writer();

	Out.WriteVarintField(1, Error.Code);

	Out.WriteLengthField(2, EncodeText(Error.Message));

	Out.WriteLengthField(3, Error.Data);

	return Out.Finish();
};
