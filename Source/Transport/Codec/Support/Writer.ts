/** Growable single-buffer byte writer shared by every proto3 encoder. */

/** Initial capacity in bytes; grows by doubling as fields are appended. */
const InitialCapacity = 64;

/** Upper bound of the varint encoding of one 64-bit value. */
const MaximumVarintBytes = 10;

export default class Writer {
	private Bytes: Uint8Array;

	private Length = 0;

	constructor(Capacity: number = InitialCapacity) {
		this.Bytes = new Uint8Array(
			Capacity > InitialCapacity ? Capacity : InitialCapacity,
		);
	}

	/** Grow the buffer so `Additional` more bytes fit. */
	private Reserve(Additional: number): void {
		const Required = this.Length + Additional;

		if (Required <= this.Bytes.length) return;

		let Capacity = this.Bytes.length * 2;

		while (Capacity < Required) Capacity *= 2;

		const Grown = new Uint8Array(Capacity);

		Grown.set(this.Bytes.subarray(0, this.Length));

		this.Bytes = Grown;
	}

	/** Append one raw byte. */
	WriteByte(Value: number): void {
		this.Reserve(1);

		this.Bytes[this.Length] = Value & 0xff;

		this.Length += 1;
	}

	/** Append raw bytes. */
	WriteBytes(Value: Uint8Array): void {
		if (Value.length === 0) return;

		this.Reserve(Value.length);

		this.Bytes.set(Value, this.Length);

		this.Length += Value.length;
	}

	/** Append one unsigned proto3 varint (negative numbers as 64-bit two's complement). */
	WriteVarint(Value: number | bigint): void {
		let Remaining =
			typeof Value === "bigint" ? Value : BigInt(Math.trunc(Value));

		if (Remaining < 0n) Remaining = BigInt.asUintN(64, Remaining);

		this.Reserve(MaximumVarintBytes);

		do {
			let Byte = Number(Remaining & 0x7fn);

			Remaining >>= 7n;

			if (Remaining > 0n) Byte |= 0x80;

			this.Bytes[this.Length] = Byte;

			this.Length += 1;
		} while (Remaining > 0n);
	}

	/** Append one varint (wire type 0) field. */
	WriteVarintField(Field: number, Value: number | bigint): void {
		this.WriteVarint((Field << 3) | 0);

		this.WriteVarint(Value);
	}

	/** Append one length-delimited (wire type 2) field. */
	WriteLengthField(Field: number, Value: Uint8Array): void {
		this.WriteVarint((Field << 3) | 2);

		this.WriteVarint(Value.length);

		this.WriteBytes(Value);
	}

	/** Return the written bytes as one exact-size copy. */
	Finish(): Uint8Array {
		return this.Bytes.slice(0, this.Length);
	}
}
