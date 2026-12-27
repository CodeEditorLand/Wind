/** Renderer transport dimension. */

type Type =
	| "ServerWS"
	| "TauriIPC"
	| "TauriChannel"
	| "TauriEvents"
	| "VinegRPC"
	| "VinegRPCWeb"
	| "WebSocketDirect"
	| "ElectronIPC"
	| "None";

export type { Type as default };
