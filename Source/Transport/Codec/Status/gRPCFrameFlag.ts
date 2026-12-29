/** gRPC frame flags. */

import {
	gRPC_FRAME_FLAG_END_STREAM,
	gRPC_FRAME_FLAG_MESSAGE,
	gRPC_FRAME_FLAG_TRAILERS,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

const Value = {
	/** Connect end-stream JSON frame. */
	EndStream: gRPC_FRAME_FLAG_END_STREAM,

	/** A length-prefixed message frame. */
	Message: gRPC_FRAME_FLAG_MESSAGE,

	/** gRPC-Web trailer frame. */
	Trailers: gRPC_FRAME_FLAG_TRAILERS,
} as const;

export default Value;
