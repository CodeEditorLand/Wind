/** Decode a response's gRPC-Web / Connect trailers into one status. */

import {
	DecodeConnectEndStream,
	DecodegRPCMessage,
	DecodegRPCWebTrailers,
	DrainFrames,
	gRPCStatus,
	gRPCStatusOfConnect,
} from "../../../Transport/Codec.js";

export default (
	Frames: ReturnType<typeof DrainFrames>,

	Response: Response,
): { Status: number; Message: string } => {

	if (Frames.Trailers.length > 0) {
		return DecodegRPCWebTrailers(
			Frames.Trailers[Frames.Trailers.length - 1]!,
		);
	}

	if (Frames.EndStream.length > 0) {
		const End = DecodeConnectEndStream(
			Frames.EndStream[Frames.EndStream.length - 1]!,
		);

		return End.Error === undefined
			? { Message: "", Status: gRPCStatus.Ok }

			: {
					Message: End.Error.Message,

					Status: gRPCStatusOfConnect(End.Error.Code),
				};
	}

	const Header = Response.headers.get("grpc-status");

	if (Header !== null) {
		return {
			Message: DecodegRPCMessage(
				Response.headers.get("grpc-message") ?? "",
			),

			Status: Number(Header),
		};
	}

	if (Response.ok) return { Message: "", Status: gRPCStatus.Ok };

	if (Response.status === 401 || Response.status === 403) {
		return {
			Message: `HTTP ${Response.status}`,

			Status: gRPCStatus.Unauthenticated,
		};
	}

	return {
		Message: `HTTP ${Response.status}`,

		Status: gRPCStatus.Unavailable,
	};
};
