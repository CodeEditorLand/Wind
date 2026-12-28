/** One framed message with its flag, or `undefined` when the buffer is incomplete. */

export default interface Interface {

	readonly Flag: number;

	readonly Body: Uint8Array;
}
