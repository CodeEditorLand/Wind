/** Route prefix → the tier that serves it; unknown prefixes fall to `_TierIPC`. */

import _ReadTier from "./_ReadTier.js";

import { ChannelRouteTier } from "../../../IPC/ChannelRouteMap.js";

declare const __LAND_ROUTE_TIER__: Readonly<Record<string, string>> | undefined;

// Bundlers that know the resolved route tiers (Sky's astro.config) define
// `__LAND_ROUTE_TIER__` to the precomputed prefix → tier table, so the map is a
// literal and the generated `ChannelRouteTier` projection never runs at
// startup. Without the define (tests, unbundled Node) the table is built from
// the generated capability mirror exactly as before.
const Value: Readonly<Record<string, string>> =
	typeof __LAND_ROUTE_TIER__ !== "undefined"
		? __LAND_ROUTE_TIER__
		: Object.fromEntries(
				Object.entries(ChannelRouteTier).map(([Prefix, Capability]) => [
					Prefix,

					_ReadTier(Capability) ?? "Mountain",
				]),
			);

export default Value;
