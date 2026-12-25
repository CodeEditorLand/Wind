/** Workbench dimension: how the UI is obtained. */

type Type =
	| "Server"
	| "Static"
	| "Bundled"
	| "Sky"
	| "RemoteWeb"
	| "Desktop"
	| "Embedded"
	| "None";

export type { Type as default };
