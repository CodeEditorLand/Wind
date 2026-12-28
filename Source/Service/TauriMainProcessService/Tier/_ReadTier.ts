// Per-subsystem tier resolution (TIER-SYSTEM Step 4b): each route prefix's
// tier capability comes from the generated `ChannelRouteTier` mirror
// (`../IPC/ChannelRouteMap.js`, projected from `Route::Tier` in Common's
// `Channel.rs` - the same rows Mountain's dispatcher gates on). A prefix
// whose capability resolves to "Node" bypasses Mountain even when
// `_TierIPC === "Mountain"`; prefixes with no mapping fall to `_TierIPC`.
/** Read `Tier<Name>` from the resolved Route tiers, or `undefined` when unset. */

import { TierOf, WindRoute } from "../../../Configuration/Route.js";

export default (Name: string): string | undefined => {

	return TierOf(WindRoute, Name);
};
