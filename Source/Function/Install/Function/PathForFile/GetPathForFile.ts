/**
 * Resolve the host path for a dropped `File` by basename, falling back to the
 * browser pseudo-path when no drop supplied a matching path.
 */

import State from "./State.js";

import Basename from "./Basename.js";

export default (File: { name?: unknown }): string => {

	const Name = typeof File?.name === "string" ? File.name : "";

	if (Name.length > 0) {
		for (
			let Index = State.DroppedPaths.length - 1;
			Index >= 0;
			Index -= 1
		) {
			const Candidate = State.DroppedPaths[Index]!;

			if (Basename(Candidate) === Name) return Candidate;
		}
	}

	return `file://${Name}`;
};
