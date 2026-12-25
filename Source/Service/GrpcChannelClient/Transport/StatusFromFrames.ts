/** Decode a response's gRPC-Web / Connect trailers into one status. */

import {
	DecodeConnectEndStream,
	DecodeGrpcMessage,
	DecodeGrpcWebTrailers,
	DrainFrames,
	GrpcStatus,
	GrpcStatusOfConnect,
} from "../../../Transport/Codec.js";

export default (
	Frames: ReturnType<typeof DrainFrames>,

	Response: Response,
): { Status: number; Message: string } => {
	if (Frames.Trailers.length > 0) {
		return DecodeGrpcWebTrailers(
			Frames.Trailers[Frames.Trailers.length - 1]!,
		);
	}

	if (Frames.EndStream.length > 0) {
		const End = DecodeConnectEndStream(
			Frames.EndStream[Frames.EndStream.length - 1]!,
		);

		return End.Error === undefined
			? { Message: "", Status: GrpcStatus.Ok }
			: {
					Message: End.Error.Message,

					Status: GrpcStatusOfConnect(End.Error.Code),
				};
	}

	const Header = Response.headers.get("grpc-status");

	if (Header !== null) {
		return {
			Message: DecodeGrpcMessage(
				Response.headers.get("grpc-message") ?? "",
			),

			Status: Number(Header),
		};
	}

	if (Response.ok) return { Message: "", Status: GrpcStatus.Ok };

	if (Response.status === 401 || Response.status === 403) {
		return {
			Message: `HTTP ${Response.status}`,

			Status: GrpcStatus.Unauthenticated,
		};
	}

	return {
		Message: `HTTP ${Response.status}`,

		Status: GrpcStatus.Unavailable,
	};
};
