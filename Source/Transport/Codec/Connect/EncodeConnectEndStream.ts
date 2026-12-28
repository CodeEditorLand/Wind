/** Encode a Connect end-stream frame (`{}` on success, `{ error }` on failure). */

import type ConnectStreamError from "./ConnectStreamError.js";

import { EncodeBoundaryJSON } from "@codeeditorland/common/Target/Function/Boundary.js";

import EncodeText from "../Support/EncodeText.js";

import Frame from "../Frame/Frame.js";

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

export default (Error?: ConnectStreamError): Uint8Array => {

	return Frame(
		EncodeText(
			EncodeBoundaryJSON(
				Error === undefined
					? {}
					: {
							error: {
								code: Error.Code,

								details: Error.Details ?? [],

								message: Error.Message,
							},
						},
			),
		),

		gRPCFrameFlag.EndStream,
	);
};
