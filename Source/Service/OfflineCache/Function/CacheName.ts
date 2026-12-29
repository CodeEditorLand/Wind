/** Service-worker cache name named by the build increment. */

import { WindRoute, type Route } from "../../../Configuration/Route.js";

import BuildIncrement from "./BuildIncrement.js";

export default (_Route: Route = WindRoute): string => {
	return `land-workbench-${BuildIncrement().replace(/[^A-Za-z0-9._-]/g, "-")}`;
};
