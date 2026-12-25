/** Renderer transport dimension. */

type Type =
	| "ServerWS"
	| "TauriIPC"
	| "TauriChannel"
	| "TauriEvents"
	| "VineGRPC"
	| "VineGRPCWeb"
	| "WebSocketDirect"
	| "ElectronIPC"
	| "None";

export type { Type as default };
