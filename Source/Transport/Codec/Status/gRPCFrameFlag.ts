/** gRPC frame flags. */

import {
	GRPC_FRAME_FLAG_END_STREAM,
	GRPC_FRAME_FLAG_MESSAGE,
	GRPC_FRAME_FLAG_TRAILERS,
} from "@codeeditorland/common/Generated/TransportPolicy.js";

const Value = {

	/** Connect end-stream JSON frame. */
	EndStream: GRPC_FRAME_FLAG_END_STREAM,

	/** A length-prefixed message frame. */
	Message: GRPC_FRAME_FLAG_MESSAGE,

	/** gRPC-Web trailer frame. */
	Trailers: GRPC_FRAME_FLAG_TRAILERS,
} as const;

export default Value;
