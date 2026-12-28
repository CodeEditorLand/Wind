/** Encode `Vine.RPCError`. */

import Concat from "../../Support/Concat.js";

import EncodeText from "../../Support/EncodeText.js";

import LengthField from "../../Support/LengthField.js";

import type RPCError from "../Type/RPCError.js";

import VarintField from "../../Support/VarintField.js";

export default (Error: RPCError): Uint8Array => {

	return Concat([
		VarintField(1, Error.Code),

		LengthField(2, EncodeText(Error.Message)),

		LengthField(3, Error.Data),
	]);
};
