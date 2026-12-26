/** Decode one proto3 varint at `Offset`; returns `[value, nextOffset]`. */

export default (
	Bytes: Uint8Array,

	Offset: number,
): [bigint, number] => {

	let Result = 0n;

	let Shift = 0n;

	let Position = Offset;

	for (;;) {
		const Byte = Bytes[Position];

		if (Byte === undefined) {
			throw new Error("Codec:Decode:truncated_varint");
		}

		Position += 1;

		Result |= BigInt(Byte & 0x7f) << Shift;

		if ((Byte & 0x80) === 0) return [Result, Position];

		Shift += 7n;

		if (Shift > 63n) {
			throw new Error("Codec:Decode:varint_too_long");
		}
	}
};
