/** gRPC frame flags. */

const Value = {

	/** Connect end-stream JSON frame. */
	EndStream: 0x02,

	/** A length-prefixed message frame. */
	Message: 0,

	/** gRPC-Web trailer frame. */
	Trailers: 0x80,
} as const;

export default Value;
