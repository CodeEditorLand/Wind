/** Encode `Vine.GenericRequest`. */

import Concat from "../../Support/Concat.js";

import EncodeText from "../../Support/EncodeText.js";

import type GenericRequest from "../Type/GenericRequest.js";

import LengthField from "../../Support/LengthField.js";

import VarintField from "../../Support/VarintField.js";

export default (Request: GenericRequest): Uint8Array => {

	return Concat([
		VarintField(1, Request.RequestIdentifier),

		LengthField(2, EncodeText(Request.Method)),

		LengthField(3, Request.Parameter),
	]);
};
