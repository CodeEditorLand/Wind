/**
 * Tier for `RoutePrefix`.
 *
 * ## Contract
 *
 * - Mountain-owned native prefixes (`nativeHost`, `window`, `nativeDialog`, `dialog`) always resolve to `"Mountain"` (see `_IsMountainOwnedRoute`), even when `TierIPC`/`TierNativeHost`/the per-route tier says `"Node"` or `"NodeDeferred"`. Cocoon is headless and answers `null` for those native capabilities, so they must never enter the Node tier.
 * - Any other mapped prefix uses its per-route tier from `_RouteTier` (projected from the generated `ChannelRouteTier`); unmapped prefixes and `null` fall back to `_TierIPC`.
 *
 * ## Limits
 *
 * - Tiers are read once at module load; the allowlist is static and exact-prefix.
 */

import _RouteTier from "./_RouteTier.js";

import _TierIPC from "./_TierIPC.js";

import _IsMountainOwnedRoute from "./_IsMountainOwnedRoute.js";

export default (RoutePrefix: string | null): string => {

	if (_IsMountainOwnedRoute(RoutePrefix)) return "Mountain";

	if (!RoutePrefix) return _TierIPC;

	return _RouteTier[RoutePrefix] ?? _TierIPC;
};
