/** Concatenate two byte arrays. */

export default (A: Uint8Array, B: Uint8Array): Uint8Array => {
	// Stream reads usually arrive with an empty carry buffer; reuse the chunk
	// instead of copying it into a fresh allocation.
	if (A.length === 0) return B;

	if (B.length === 0) return A;

	const Out = new Uint8Array(A.length + B.length);

	Out.set(A, 0);

	Out.set(B, A.length);

	return Out;
};
