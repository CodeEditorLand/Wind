/**
 * Tier for `RoutePrefix`.
 *
 * ## Contract
 *
 * - Mountain-owned native prefixes (`nativeHost`, `window`, `nativeDialog`, `dialog`) always resolve to `"Mountain"` (see `_IsMountainOwnedRoute`), even when `TierIPC`/`TierNativeHost`/the per-route tier says `"Node"` or `"NodeDeferred"`. Cocoon is headless and answers `null` for those native capabilities, so they must never enter the Node tier.
 * - Any other mapped prefix uses its per-route tier from `_RouteTier` (projected from the generated `ChannelRouteTier`); unmapped prefixes and `null` fall back to `_TierIPC`.
 * - When the bundler substituted `__LAND_ROUTE_DISPATCH__` (Sky's astro config, fed by the generated `Tier/Generated/RouteDispatch.ts` and the same projection the knowledge DCE machine records), the complete prefix → tier table — pins included — is a literal and is consulted first; the runtime pin check and `_RouteTier` projection are dead code and fold away. Without the define (tests, unbundled Node) the runtime path below is unchanged.
 *
 * ## Limits
 *
 * - Tiers are read once at module load; the allowlist is static and exact-prefix.
 */

import _RouteTier from "./_RouteTier.js";

import _TierIPC from "./_TierIPC.js";

import _IsMountainOwnedRoute from "./_IsMountainOwnedRoute.js";

declare const __LAND_ROUTE_DISPATCH__:
	Readonly<Record<string, string>> | undefined;

const BakedDispatch: Readonly<Record<string, string>> | undefined =
	typeof __LAND_ROUTE_DISPATCH__ !== "undefined"
		? __LAND_ROUTE_DISPATCH__
		: undefined;

export default (RoutePrefix: string | null): string => {

	if (BakedDispatch !== undefined) {
		return RoutePrefix === null
			? _TierIPC
			: (BakedDispatch[RoutePrefix] ?? _TierIPC);
	}

	if (_IsMountainOwnedRoute(RoutePrefix)) return "Mountain";

	if (!RoutePrefix) return _TierIPC;

	return _RouteTier[RoutePrefix] ?? _TierIPC;
};
