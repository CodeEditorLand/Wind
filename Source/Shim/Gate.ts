/**
 * # Wind/Source/Shim/Gate.ts: boolean flags derived from the build-time `TierShim` level.
 *
 * @module Wind/Shim/Gate
 *
 * ## Contract
 *
 * - `Level` is the build-time `__LandTier_Shim__` define when the compiler substituted it (so `TierShim=None` folds `IsEnabled` to `false`), else `ShimLevelOf(WindRoute)` from the resolved route tiers, else `"None"`.
 * - `IsEnabled` is `Level !== "None"`; `IsProxy` is `Level === "Proxy"`; `IsReplace` covers `Replace`, `Own` and `Preempt`; `IsOwn` covers `Own` and `Preempt`; `IsPreempt` is `Level === "Preempt"`.
 *
 * ## Limits
 *
 * - Reads a build-time constant (or the route record) only; it does not validate the level string and exposes no runtime override.
 * - The `__LandTier_Shim__` read is direct at module top level (not through a helper call) so a `None` define is constant-foldable and bundled builds dead-code-eliminate the shim modules.
 *
 * Because: the value is baked by the build's `define` substitution (`__LandTier_Shim__`), so a `None` build dead-code-eliminates the shim modules.
 */

import { ShimLevelOf, WindRoute } from "../Configuration/Route.js";

import type { ShimLevel } from "./Type.js";

declare const __LandTier_Shim__: string;

/**
 * Resolved shim level from the single Route record: the build-time
 * `__LandTier_Shim__` define when the compiler substituted it, else `TierShim` from
 * the resolved route tiers/environment, else `"None"`. No env copy lives here.
 */
const Level: ShimLevel =
	typeof __LandTier_Shim__ === "string" && __LandTier_Shim__.length > 0
		? (__LandTier_Shim__ as ShimLevel)

		: ShimLevelOf(WindRoute);

/** Master gate: true when ANY shim functionality is active */
const IsEnabled: boolean = Level !== "None";

/** Audit-only mode: observe, don't change anything */
const IsProxy: boolean = Level === "Proxy";

/** Service replacement active */
const IsReplace: boolean =
	Level === "Replace" || Level === "Own" || Level === "Preempt";

/** Full container ownership active */
const IsOwn: boolean = Level === "Own" || Level === "Preempt";

/** Nuclear option: Land controls BrowserMain.open() */
const IsPreempt: boolean = Level === "Preempt";

/** The current shim level */
const CurrentLevel: ShimLevel = Level;

export {
	// types
	type ShimLevel,
	// values
	IsEnabled,
	IsProxy,
	IsReplace,
	IsOwn,
	IsPreempt,
	CurrentLevel,
};
