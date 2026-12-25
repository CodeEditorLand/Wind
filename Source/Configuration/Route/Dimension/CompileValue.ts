/** Compile dimension: which Rest flavour/compile output the route needs. */

type Type =
	| "Server"
	| "Static"
	| "ExtensionHost"
	| "ExtensionHostWorker"
	| "IPC"
	| "Desktop";

export type { Type as default };
