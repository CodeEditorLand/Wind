/** Basename of a host path without its trailing separators. */

export default (Path: string): string => {
	const Trimmed = Path.replace(/[\\/]+$/, "");

	const Parts = Trimmed.split(/[\\/]/);

	return Parts[Parts.length - 1] ?? "";
};
