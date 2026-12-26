/** Explicit gRPC error carrying a status code and message. */

export default class Class extends Error {

	/** Numeric gRPC status code. */
	readonly Status: number;

	constructor(Status: number, Message: string) {
		super(Message);

		this.name = "GrpcError";

		this.Status = Status;
	}
}
