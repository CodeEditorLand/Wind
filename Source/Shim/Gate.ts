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

export { default as IsEnabled } from "./Gate/IsEnabled.js";

export { default as IsProxy } from "./Gate/IsProxy.js";

export { default as IsReplace } from "./Gate/IsReplace.js";

export { default as IsOwn } from "./Gate/IsOwn.js";

export { default as IsPreempt } from "./Gate/IsPreempt.js";

export { default as CurrentLevel } from "./Gate/CurrentLevel.js";

export type { default as ShimLevel } from "./Type/ShimLevel.js";
