/**
 * Select the renderer transport from the route. The legacy `sky://` bridge is
 * active only for the legacy `Sky` workbench or an explicit `TauriEvents`
 * route; vanilla workbench routes (`Static`/`Bundled`) retire it and use the
 * R5 `TauriChannelClient` (`IMainProcessService`/`ChannelClient` over Tauri IPC
 * binary framing).
 */

import type Route from "../Contract/Route.js";

import type TransportSelection from "./TransportSelection.js";

export default (Route: Route): TransportSelection => {

	if (Route.Transport === "TauriEvents") {
		return {
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriEvents",
		};
	}

	if (Route.Transport === "VinegRPC" || Route.Transport === "VinegRPCWeb") {
		return {
			LegacyEvents: false,

			MainProcessService: "gRPCChannelClient",

			Renderer:
				Route.Transport === "VinegRPC" ? "VinegRPC" : "VinegRPCWeb",
		};
	}

	if (Route.Transport === "TauriIPC" || Route.Transport === "TauriChannel") {
		const Sky = Route.Workbench === "Sky";

		return {
			LegacyEvents: Sky,

			MainProcessService: Sky
				? "TauriMainProcessService"
				: "TauriChannelClient",

			Renderer: "TauriChannel",
		};
	}

	if (Route.Transport === "ServerWS") {
		return {
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ServerWS",
		};
	}

	if (Route.Transport === "WebSocketDirect") {
		return {
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "WebSocketDirect",
		};
	}

	if (Route.Transport === "ElectronIPC") {
		return {
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ElectronIPC",
		};
	}

	return {
		LegacyEvents: false,

		MainProcessService: "None",

		Renderer: "None",
	};
};
