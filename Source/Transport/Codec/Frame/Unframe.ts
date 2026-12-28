/** Extract the first uncompressed message from a gRPC frame stream. */

import gRPCFrameFlag from "../Status/gRPCFrameFlag.js";

import UnframeWithFlag from "./UnframeWithFlag.js";

export default (Bytes: Uint8Array): Uint8Array | undefined => {

	const Message = UnframeWithFlag(Bytes);

	if (Message === undefined) return undefined;

	if (Message.Flag !== gRPCFrameFlag.Message) {
		throw new Error("Codec:Frame:compressed_unsupported");
	}

	return Message.Body;
};
