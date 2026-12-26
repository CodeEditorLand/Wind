/**
 * Resolve the shim level once: build-time `__LandTier_Shim__` define, then the
 * resolved `TierShim` value, then `"None"`.
 */

import type Route from "../Contract/Route.js";

import type { ShimLevel } from "../../../Shim/Type.js";

declare const __LandTier_Shim__: string;

export default (Route: Route): ShimLevel => {

	if (typeof __LandTier_Shim__ === "string" && __LandTier_Shim__.length > 0) {
		return __LandTier_Shim__ as ShimLevel;
	}

	const FromRoute = Route.Tiers["Shim"];

	if (typeof FromRoute === "string" && FromRoute.length > 0) {
		return FromRoute as ShimLevel;
	}

	return "None";
};
