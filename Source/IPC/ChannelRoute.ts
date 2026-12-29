/**
 * # Wind/Source/IPC/ChannelRoute.ts: resolves a VS Code IPC channel id to its Mountain wire prefix.
 *
 * @module Wind/IPC/ChannelRoute
 *
 * ## Contract
 *
 * - `RoutePrefixes` is the set of prefixes before `:` in the generated compact `ChannelRoutePrefixes` projection of the channel registry.
 * - `ResolveRoute(ChannelName) -> string | null`: returns the `ChannelRouteAlias` entry when present, else `ChannelName` when it is in `RoutePrefixes` or `RoutePredicatePrefixes`, else `null`.
 * - `MUST` derive routing data from the generated `Channel.Constants.ts` and `ChannelRouteMap.ts` mirrors of `Element/Common/Configuration/Source/Workbench/IPC/Channel.rs`; no routing data is authored here.
 *
 * ## Limits
 *
 * - Returns `null` for unknown channels so callers treat them as a miss rather than sending an unknown Mountain command.
 */

import { ChannelRoutePrefixes } from "./Channel.Constants.js";

import {
	ChannelRouteAlias,
	RoutePredicatePrefixes,
} from "./ChannelRouteMap.js";

declare const __LAND_ROUTE_PREFIXES__: readonly string[] | undefined;

/** Wire prefixes declared by the generated compact channel registry projection. */
// Bundlers that know the build (Sky's astro.config) define
// `__LAND_ROUTE_PREFIXES__` to the precomputed prefix list; without the define
// (tests, unbundled Node) the generated `ChannelRoutePrefixes` projection is
// used directly, so the full `Channel.Table.ts` row table is never pulled into
// this startup path.
const RoutePrefixes: ReadonlySet<string> =
	typeof __LAND_ROUTE_PREFIXES__ !== "undefined"
		? new Set(__LAND_ROUTE_PREFIXES__)
		: new Set(ChannelRoutePrefixes);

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
