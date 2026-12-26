/** FNV-1a 32-bit hex digest, deterministic across runtimes. */

export default (Text: string): string => {

	let Hash = 0x811c9dc5;

	for (let Index = 0; Index < Text.length; Index += 1) {
		Hash ^= Text.charCodeAt(Index);

		Hash = Math.imul(Hash, 0x01000193) >>> 0;
	}

	return Hash.toString(16).padStart(8, "0");
};
