/** Visitor for one proto3 field walk. */

export default interface Interface {

	Varint(Field: number, Value: bigint): void;

	Bytes(Field: number, Value: Uint8Array): void;
}
