/**
 * Default route-aware factory: gRPC routes create a `gRPCChannelClient`; Tauri
 * routes create a `TauriMainProcessService`. A route whose
 * `MainProcessServiceFactory` is `null` (the vanilla workbench owns
 * `ServerWS`, `WebSocketDirect` or `ElectronIPC`, or the route has no
 * renderer) has no Wind renderer transport and is refused instead of creating
 * a fake Tauri service.
 */

import {
	SelectTransport,
	WindRoute,
	type Route,
} from "../../../Configuration/Route.js";

import { CreategRPCChannelClient } from "../../gRPCChannelClient.js";

import { MainProcessServiceFactory } from "../../TauriChannelClient.js";

import { TauriMainProcessService } from "../../TauriMainProcessService.js";

import type RendererFactory from "../Type/RendererFactory.js";

export default (Route: Route = WindRoute): RendererFactory => {
	const Selected = MainProcessServiceFactory(SelectTransport(Route));

	return (_Key, _Kind, ID) => {
		if (Selected === "gRPCChannelClient") {
			return CreategRPCChannelClient();
		}

		if (Selected === null) {
			throw new Error(
				`RendererRegistry: route ${Route.Route} has no Wind renderer transport (renderer ${SelectTransport(Route).Renderer})`,
			);
		}

		return new TauriMainProcessService(
			typeof ID === "number" ? ID : Number(ID) || 0,
		);
	};
};
