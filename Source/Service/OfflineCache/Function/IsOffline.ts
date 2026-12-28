/** Whether the route is the offline/PWA route (`RendererPlan(Route).Offline`). */

import type { Route } from "../../../Configuration/Route.js";

import { RendererPlan, WindRoute } from "../../../Configuration/Route.js";

export default (Route: Route = WindRoute): boolean => {

	return RendererPlan(Route).Offline;
};
