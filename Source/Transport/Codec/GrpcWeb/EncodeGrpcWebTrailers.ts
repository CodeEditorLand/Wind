/** Build one gRPC-Web trailer frame carrying `grpc-status` and `grpc-message`. */

import EncodeText from "../Support/EncodeText.js";

import Frame from "../Frame/Frame.js";

import GrpcFrameFlag from "../Status/GrpcFrameFlag.js";

export default (
	Status: number,

	Message = "",
): Uint8Array => {
	let Body = `grpc-status: ${Status}\r\n`;

	if (Message.length > 0) {
		Body += `grpc-message: ${encodeURIComponent(Message)}\r\n`;
	}

	return Frame(EncodeText(Body), GrpcFrameFlag.Trailers);
};
