/** Tier for `RoutePrefix`, falling back to `_TierIPC` when the prefix has no mapping. */

import _RouteTier from "./_RouteTier.js";

import _TierIPC from "./_TierIPC.js";

export default (RoutePrefix: string | null): string => {
	if (!RoutePrefix) return _TierIPC;

	return _RouteTier[RoutePrefix] ?? _TierIPC;
};
