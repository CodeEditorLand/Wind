/** Compile dimension: which Rest flavour/compile output the route needs. */

type DimensionCompileValue =
	| "Server"
	| "Static"
	| "ExtensionHost"
	| "ExtensionHostWorker"
	| "IPC"
	| "Desktop";

export type { DimensionCompileValue as default };
