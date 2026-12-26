/** Return one tier value from the resolved route, or `undefined` when absent. */

import type Route from "../Contract/Route.js";

export default (Route: Route, Name: string): string | undefined => {

	return Route.Tiers[Name];
};
