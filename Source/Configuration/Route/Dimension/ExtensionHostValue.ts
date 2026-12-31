/** Extension-host dimension: where the extension host runs. */

type DimensionExtensionHostValue =
	| "ServerNode"
	| "CocoonNode"
	| "CocoonInProcess"
	| "GroveWASM"
	| "WebWorker"
	| "ExtensionHostWorker"
	| "None";

export type { DimensionExtensionHostValue as default };
