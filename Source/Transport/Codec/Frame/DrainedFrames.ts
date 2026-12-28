/** Frames drained from one stream buffer. */

export default interface Interface {

	readonly Messages: Uint8Array[];

	readonly Trailers: Uint8Array[];

	readonly EndStream: Uint8Array[];

	readonly Rest: Uint8Array;
}
