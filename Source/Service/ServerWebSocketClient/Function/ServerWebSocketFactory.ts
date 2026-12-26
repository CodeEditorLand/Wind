/**
 * The renderer `IMainProcessService` factory for a route: `ServerWebSocket`
 * when `RendererPlan(Route).Renderer === "ServerWS"`, otherwise `null`.
 */

import type { Route } from "../../../Configuration/Route.js";

import { RendererPlan, SelectTransport } from "../../../Configuration/Route.js";

export default (Route: Route): "ServerWebSocket" | null => {

	if (SelectTransport(Route).Renderer !== "ServerWS") return null;

	return RendererPlan(Route).Bridge === "ServerWS" ? "ServerWebSocket" : null;
};
