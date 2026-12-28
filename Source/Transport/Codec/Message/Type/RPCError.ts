/** One `Vine.RPCError` payload. */

export default interface Interface {

	readonly Code: number;

	readonly Message: string;

	readonly Data: Uint8Array;
}
