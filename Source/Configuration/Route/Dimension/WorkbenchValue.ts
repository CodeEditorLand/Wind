/** Workbench dimension: how the UI is obtained. */

type DimensionWorkbenchValue =
	| "Server"
	| "Static"
	| "Bundled"
	| "Sky"
	| "RemoteWeb"
	| "Desktop"
	| "Embedded"
	| "None";

export type { DimensionWorkbenchValue as default };
