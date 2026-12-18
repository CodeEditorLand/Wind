/**
 * @module Wind/IPC/ChannelRoute
 * @description
 * Resolves a VS Code IPC channel id to the Mountain wire prefix.
 *
 * The prefix set is derived from the generated `Channel` registry (the
 * TypeScript mirror of
 * `Element/Common/Configuration/Source/IPC/Channel.rs`), so a channel routes
 * only when Mountain declares a wire for its prefix. `ChannelRouteAlias` is
 * the authored remainder: channels whose Mountain prefix differs from the
 * VS Code channel id.
 *
 * `RoutePredicatePrefixes` names the prefixes Mountain matches with a
 * `starts_with` predicate instead of a literal `prefix:method` wire, so they
 * are absent from the wire registry by construction.
 */

import Channel from "./Channel.js";

/** Channel ids whose Mountain wire prefix differs from the channel id. */
export const ChannelRouteAlias: Readonly<Record<string, string>> = {
	localFilesystem: "file",

	localFileSystem: "file",

	localGit: "git",

	extensionManagement: "extensions",

	extensionGallery: "extensions",

	browserViewGroup: "browserView",

	watcher: "file",
};

/**
 * Prefixes Mountain serves through a `starts_with("prefix:")` predicate
 * (`DispatchMatch.rs`) rather than a literal wire in the registry.
 */
export const RoutePredicatePrefixes: readonly string[] = [
	"extensionHostStarter",

	"localPty",
];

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
