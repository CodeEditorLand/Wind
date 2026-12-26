/**
 * Resolve the renderer `IMainProcessService` factory for a route selection:
 * `TauriChannelClient` (R5) for vanilla workbench routes, the legacy bridge
 * for `Sky`/`TauriEvents`, `gRPCChannelClient` for `VineGRPC`/`VineGRPCWeb`,
 * and `null` when Wind is not the renderer transport.
 */

import type { TransportSelection } from "../../../Configuration/Route.js";

export default (
	Selection: TransportSelection,
):
	| "TauriChannelClient"
	| "TauriMainProcessService"
	| "GrpcChannelClient"
	| null => {

	return Selection.MainProcessService === "None"
		? null
		: Selection.MainProcessService;
};
