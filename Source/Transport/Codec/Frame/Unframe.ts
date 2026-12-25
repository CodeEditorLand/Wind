/** Extract the first uncompressed message from a gRPC frame stream. */

import GrpcFrameFlag from "../Status/GrpcFrameFlag.js";

import UnframeWithFlag from "./UnframeWithFlag.js";

export default (Bytes: Uint8Array): Uint8Array | undefined => {
	const Message = UnframeWithFlag(Bytes);

	if (Message === undefined) return undefined;

	if (Message.Flag !== GrpcFrameFlag.Message) {
		throw new Error("Codec:Frame:compressed_unsupported");
	}

	return Message.Body;
};
