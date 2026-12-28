/** One `Vine.GenericRequest`. */

export default interface Interface {

	readonly RequestIdentifier: number;

	readonly Method: string;

	readonly Parameter: Uint8Array;
}
