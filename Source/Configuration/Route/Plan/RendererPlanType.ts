/** Renderer plan for a route: transport selection plus the family flags. */

import type HostMode from "../Dimension/HostMode.js";
import type WindowMode from "../Dimension/WindowMode.js";
import type WorkspaceMode from "../Dimension/WorkspaceMode.js";
import type TransportSelection from "./TransportSelection.js";

export default interface Interface {
	/** The renderer transport selected by `SelectTransport`. */
	readonly Renderer: TransportSelection["Renderer"];

	/** Whether the legacy `sky://` bridge is active. */
	readonly LegacyEvents: boolean;

	/** Which `IMainProcessService` the renderer uses (`None` when not Wind's path). */
	readonly MainProcessService: TransportSelection["MainProcessService"];

	/** The bridge Wind runs (`TauriChannelClient`, `TauriMainProcessService`, or the non-Wind renderer). */
	readonly Bridge:
		| "TauriChannelClient"
		| "TauriMainProcessService"
		| "gRPCChannelClient"
		| "ServerWS"
		| "WebSocketDirect"
		| "ElectronIPC"
		| "None";

	/** `true` when the route has no window/renderer (Shell Node: R33/R34 headless). */
	readonly Headless: boolean;

	/** `true` for embedded bundled workbench routes (R30/R31/R39/R44: Tauri + Bundled/Embedded). */
	readonly Embedded: boolean;

	/** `true` for remote workbench routes (R12/R20/R28/R38: Workbench RemoteWeb). */
	readonly Remote: boolean;

	/** `true` for offline/PWA routes (R40). */
	readonly Offline: boolean;

	/** Window mode (R35 multi-window). */
	readonly Windows: WindowMode;

	/** Workspace mode (R36 multi-workspace). */
	readonly Workspace: WorkspaceMode;

	/** Extension-host mode (R16/R37 multi-host). */
	readonly Hosts: HostMode;
}
