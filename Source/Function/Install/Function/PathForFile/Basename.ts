/** Basename of a host path without its trailing separators. */

export default (Path: string): string => {

	const Parts = Path.replace(/[\\/]+$/, "").split(/[\\/]/);

	return Parts[Parts.length - 1] ?? "";
};
