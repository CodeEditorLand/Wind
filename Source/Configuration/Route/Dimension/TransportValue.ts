/** Renderer transport dimension. */

type DimensionTransportValue =
	| "ServerWS"
	| "TauriIPC"
	| "TauriChannel"
	| "TauriEvents"
	| "VinegRPC"
	| "VinegRPCWeb"
	| "WebSocketDirect"
	| "ElectronIPC"
	| "None";

export type { DimensionTransportValue as default };
