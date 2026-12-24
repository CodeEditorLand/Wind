/** One renderer transport selection derived from the route. */

export default interface Interface {
	/** The renderer transport Wind uses (or `None` when Wind is not in the path). */
	readonly Renderer:
		| "TauriChannel"
		| "TauriEvents"
		| "VineGRPC"
		| "VineGRPCWeb"
		| "ServerWS"
		| "WebSocketDirect"
		| "ElectronIPC"
		| "None";

	/** Whether the legacy `sky://` event bridge (`ChannelEventBridge`) is active. */
	readonly LegacyEvents: boolean;

	/**
	 * Which `IMainProcessService` implementation the renderer uses:
	 * `TauriChannelClient` = the R5 renderer (vanilla `IPCClient`/`ChannelClient`
	 * over Tauri IPC binary framing, `TauriChannelClient.ts`) for vanilla
	 * workbench routes; `TauriMainProcessService` = Wind's channel bridge for the
	 * legacy `Sky` workbench / `TauriEvents` route; `GrpcChannelClient` = the
	 * RendererService gRPC client (`GrpcChannelClient.ts`) for the `VineGRPC` and
	 * `VineGRPCWeb` routes; `None` = not Wind's path.
	 */
	readonly MainProcessService:
		| "TauriChannelClient"
		| "TauriMainProcessService"
		| "GrpcChannelClient"
		| "None";
}
