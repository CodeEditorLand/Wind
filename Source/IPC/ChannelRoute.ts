/**
 * @module Wind/IPC/ChannelRoute
 * @description
 * Resolves a VS Code IPC channel id to the Mountain wire prefix.
 *
 * The prefix set is derived from the generated `Channel` registry (the
 * TypeScript mirror of
 * `Element/Common/Configuration/Source/IPC/Channel.rs`), so a channel routes
 * only when Mountain declares a wire for its prefix. The alias and predicate
 * tables come from the generated `ChannelRouteMap` mirror of the same file's
 * `Route` module — no routing data is authored here.
 */

import Channel from "./Channel.js";
import {
	ChannelRouteAlias,
	RoutePredicatePrefixes,
} from "./ChannelRouteMap.js";

export { ChannelRouteAlias, RoutePredicatePrefixes };

/** Wire prefixes declared by the generated `Channel` registry. */
const RoutePrefixes: ReadonlySet<string> = new Set(
	Object.values(Channel).map((Wire) => Wire.slice(0, Wire.indexOf(":"))),
);

/**
 * Resolve a channel id to its Mountain route prefix.
 *
 * Returns `null` when no prefix owns the channel: the caller then treats the
 * call as a miss instead of sending it to an unknown Mountain command.
 */
export function ResolveRoute(ChannelName: string): string | null {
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
}
