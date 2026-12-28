/** Concatenate two byte arrays. */

export default (A: Uint8Array, B: Uint8Array): Uint8Array => {

	const Out = new Uint8Array(A.length + B.length);

	Out.set(A, 0);

	Out.set(B, A.length);

	return Out;
};
