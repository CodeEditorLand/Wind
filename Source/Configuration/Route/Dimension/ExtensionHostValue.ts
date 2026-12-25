/** Extension-host dimension: where the extension host runs. */

type Type =
	| "ServerNode"
	| "CocoonNode"
	| "CocoonInProcess"
	| "GroveWASM"
	| "WebWorker"
	| "ExtensionHostWorker"
	| "None";

export type { Type as default };
