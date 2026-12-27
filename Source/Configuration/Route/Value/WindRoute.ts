/**
 * The route Wind resolved from the current build/runtime environment.
 *
 * Bundlers that know the build environment (Sky's Vite/Astro config) define
 * `__LAND_ROUTE__` to the JSON of the route resolved at build time, so the
 * production bundle carries the record as a literal and the runtime resolver,
 * its profile/overlay/catalog tables and their parsing are dead code. When the
 * define is absent (tests, unbundled Node imports, dev servers that do not
 * define it) the original runtime resolution is preserved.
 */

import ResolveRoute from "../Resolve/ResolveRoute.js";

import type Route from "../Contract/Route.js";

declare const __LAND_ROUTE__: Route | undefined;

const Value: Route =
	typeof __LAND_ROUTE__ !== "undefined" ? __LAND_ROUTE__ : ResolveRoute();

export default Value;
