/** Parse a comma/plus separated compile list into canonical values. */

import type CompileValue from "../Dimension/CompileValue.js";

export default (Value: string | undefined): CompileValue[] => {

	if (!Value) return [];

	const Known: CompileValue[] = [
		"Server",

		"Static",

		"ExtensionHost",

		"ExtensionHostWorker",

		"IPC",

		"Desktop",
	];

	return Value.split(/[,+]/)
		.map((Each) => Each.trim())
		.filter((Each): Each is CompileValue =>
			(Known as string[]).includes(Each),
		);
};
