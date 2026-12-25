/** The route Wind resolved from the current build/runtime environment. */

import ResolveRoute from "../Resolve/ResolveRoute.js";

import type Route from "../Contract/Route.js";

const Value: Route = ResolveRoute();

export default Value;
