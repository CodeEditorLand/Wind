/**
 * Default route-aware factory: gRPC routes create a `GrpcChannelClient`; Tauri
 * routes create a `TauriMainProcessService`.
 */

import type RendererFactory from "../Type/RendererFactory.js";

import type { Route } from "../../../Configuration/Route.js";

import { SelectTransport, WindRoute } from "../../../Configuration/Route.js";

import { CreateGrpcChannelClient } from "../../GrpcChannelClient.js";

import { MainProcessServiceFactory } from "../../TauriChannelClient.js";

import { TauriMainProcessService } from "../../TauriMainProcessService.js";

export default (Route: Route = WindRoute): RendererFactory => {
	const Selected = MainProcessServiceFactory(SelectTransport(Route));

	return (_Key, _Kind, ID) => {
		if (Selected === "GrpcChannelClient") {
			return CreateGrpcChannelClient();
		}

		return new TauriMainProcessService(
			typeof ID === "number" ? ID : Number(ID) || 0,
		);
	};
};
