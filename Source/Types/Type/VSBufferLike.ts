/** Structural `VSBuffer` shape from Rest's compiled `buffer.js`; one shared type for every Wind transport client. */

export default interface Interface {
	readonly buffer: Uint8Array;

	readonly byteLength: number;
}
