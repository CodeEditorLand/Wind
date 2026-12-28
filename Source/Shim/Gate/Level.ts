/**
 * Resolved shim level from the single Route record: the build-time
 * `__LandTier_Shim__` define when the compiler substituted it, else `TierShim` from
 * the resolved route tiers/environment, else `"None"`. No env copy lives here.
 */

import { ShimLevelOf, WindRoute } from "../../Configuration/Route.js";

import type { ShimLevel } from "../Type.js";

declare const __LandTier_Shim__: string;

const Value: ShimLevel =
	typeof __LandTier_Shim__ === "string" && __LandTier_Shim__.length > 0
		? (__LandTier_Shim__ as ShimLevel)

		: ShimLevelOf(WindRoute);

export default Value;
