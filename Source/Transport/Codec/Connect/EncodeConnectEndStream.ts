/** Encode a Connect end-stream frame (`{}` on success, `{ error }` on failure). */

import type ConnectStreamError from "./ConnectStreamError.js";
import EncodeText from "../Support/EncodeText.js";
import Frame from "../Frame/Frame.js";
import GrpcFrameFlag from "../Status/GrpcFrameFlag.js";

export default (Error?: ConnectStreamError): Uint8Array => {
	const Payload =
		Error === undefined
			? {}
			: {
					error: {
						code: Error.Code,

						details: Error.Details ?? [],

						message: Error.Message,
					},
				};

	return Frame(
		EncodeText(JSON.stringify(Payload)),

		GrpcFrameFlag.EndStream,
	);
};
