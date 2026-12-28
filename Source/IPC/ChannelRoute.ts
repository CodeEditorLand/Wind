/**
 * # Wind/Source/IPC/ChannelRoute.ts: resolves a VS Code IPC channel id to its Mountain wire prefix.
 *
 * @module Wind/IPC/ChannelRoute
 *
 * ## Contract
 *
 * - `RoutePrefixes` is the set of prefixes before `:` in the generated `Channel` registry values.
 * - `ResolveRoute(ChannelName) -> string | null`: returns the `ChannelRouteAlias` entry when present, else `ChannelName` when it is in `RoutePrefixes` or `RoutePredicatePrefixes`, else `null`.
 * - `MUST` derive routing data from the generated `Channel` and `ChannelRouteMap` mirrors of `Element/Common/Configuration/Source/IPC/Channel.rs`; no routing data is authored here.
 *
 * ## Limits
 *
 * - Returns `null` for unknown channels so callers treat them as a miss rather than sending an unknown Mountain command.
 */

import Channel from "./Channel.js";

import {
	ChannelRouteAlias,
	RoutePredicatePrefixes,
} from "./ChannelRouteMap.js";

declare const __LAND_ROUTE_PREFIXES__: readonly string[] | undefined;

/** Wire prefixes declared by the generated `Channel` registry. */
// Bundlers that know the build (Sky's astro.config) define
// `__LAND_ROUTE_PREFIXES__` to the precomputed prefix list, so the generated
// `Channel` registry (586 entries) is not pulled into the bundle for this
// lookup. Without the define (tests, unbundled Node) the set is built from
// the registry exactly as before.
const RoutePrefixes: ReadonlySet<string> =
	typeof __LAND_ROUTE_PREFIXES__ !== "undefined"
		? new Set(__LAND_ROUTE_PREFIXES__)

		: new Set(
				Object.values(Channel).map((Wire) =>
					Wire.slice(0, Wire.indexOf(":")),
				),
			);

/**
 * Resolve a channel id to its Mountain route prefix.
 *
 * Returns `null` when no prefix owns the channel: the caller then treats the
 * call as a miss instead of sending it to an unknown Mountain command.
 */
export default (ChannelName: string): string | null => {

	const Alias = ChannelRouteAlias[ChannelName];

	if (Alias !== undefined) {
		return Alias;
	}

	if (
		RoutePrefixes.has(ChannelName) ||
		RoutePredicatePrefixes.includes(ChannelName)
	) {
		return ChannelName;
	}

	return null;
};
