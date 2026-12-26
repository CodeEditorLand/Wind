/** Convert a frame payload (`number[]`) to a `Uint8Array`, or `null` when malformed. */

export default (Frame: unknown): Uint8Array | null => {

	if (!Array.isArray(Frame)) return null;

	for (const Byte of Frame) {
		if (typeof Byte !== "number" || Byte < 0 || Byte > 255) return null;
	}

	return Uint8Array.from(Frame as number[]);
};
