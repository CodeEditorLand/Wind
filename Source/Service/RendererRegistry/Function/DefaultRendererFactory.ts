/**
 * Default route-aware factory: gRPC routes create a `gRPCChannelClient`; Tauri
 * routes create a `TauriMainProcessService`.
 */

import type RendererFactory from "../Type/RendererFactory.js";

import type { Route } from "../../../Configuration/Route.js";

import { SelectTransport, WindRoute } from "../../../Configuration/Route.js";

import { CreategRPCChannelClient } from "../../gRPCChannelClient.js";

import { MainProcessServiceFactory } from "../../TauriChannelClient.js";

import { TauriMainProcessService } from "../../TauriMainProcessService.js";

export default (Route: Route = WindRoute): RendererFactory => {

	const Selected = MainProcessServiceFactory(SelectTransport(Route));

	return (_Key, _Kind, ID) => {
		if (Selected === "gRPCChannelClient") {
			return CreategRPCChannelClient();
		}

		return new TauriMainProcessService(
			typeof ID === "number" ? ID : Number(ID) || 0,
		);
	};
};
