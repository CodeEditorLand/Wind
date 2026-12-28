/** Encode one unsigned proto3 varint (negative numbers as 64-bit two's complement). */

export default (Value: number | bigint): Uint8Array => {

	const Bytes: number[] = [];

	let Remaining =
		typeof Value === "bigint" ? Value : BigInt(Math.trunc(Value));

	if (Remaining < 0n) Remaining = BigInt.asUintN(64, Remaining);

	do {
		let Byte = Number(Remaining & 0x7fn);

		Remaining >>= 7n;

		if (Remaining > 0n) Byte |= 0x80;

		Bytes.push(Byte);
	} while (Remaining > 0n);

	return Uint8Array.from(Bytes);
};
