/** Concatenate byte arrays into one new buffer. */

export default (Parts: readonly Uint8Array[]): Uint8Array => {

	let Length = 0;

	for (const Part of Parts) Length += Part.length;

	const Out = new Uint8Array(Length);

	let Offset = 0;

	for (const Part of Parts) {
		Out.set(Part, Offset);

		Offset += Part.length;
	}

	return Out;
};
