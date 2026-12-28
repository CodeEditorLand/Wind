/** One unary reply: the message body plus the gRPC status. */

export default interface Interface {

	readonly Body: Uint8Array;

	readonly Status: number;

	readonly Message: string;
}
