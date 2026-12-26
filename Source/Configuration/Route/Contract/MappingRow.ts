/** A mapping row: route shape plus optional overlay/tier/flavor deltas. */

import type RouteAxes from "./RouteAxes.js";

import type RouteShape from "./RouteShape.js";

export default interface Interface extends Partial<RouteShape> {

	readonly Name?: string;

	readonly ProductFlavor?: string;

	readonly Flavor?: readonly string[];

	readonly Tiers?: Readonly<Record<string, string>>;

	readonly Axes?: Partial<RouteAxes>;
}
