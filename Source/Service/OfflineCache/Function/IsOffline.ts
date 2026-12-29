/** Whether the route is the offline/PWA route (`RendererPlan(Route).Offline`). */

import {
	RendererPlan,
	WindRoute,
	type Route,
} from "../../../Configuration/Route.js";

export default (Route: Route = WindRoute): boolean => {
	return RendererPlan(Route).Offline;
};
