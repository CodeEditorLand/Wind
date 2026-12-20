/**
 * # Wind/Source/Shim/Gate.ts: boolean flags derived from the build-time `TierShim` level.
 *
 * @module Wind/Shim/Gate
 *
 * ## Contract
 *
 * - `CurrentLevel` is `__LandTier_Shim__` cast to `ShimLevel`, defaulting to `"None"` when empty.
 * - `IsEnabled` is `Level !== "None"`; `IsProxy` is `Level === "Proxy"`; `IsReplace` covers `Replace`, `Own` and `Preempt`; `IsOwn` covers `Own` and `Preempt`; `IsPreempt` is `Level === "Preempt"`.
 *
 * ## Limits
 *
 * - Reads a build-time constant only; it does not validate the level string and exposes no runtime override.
 *
 * Because: the value is baked by esbuild's `define` substitution (`__LandTier_Shim__`), so a `None` build dead-code-eliminates the shim modules.
 */

import type { ShimLevel } from "./Type.js";

/**
 * esbuild `define` replaces this `declare const` with the baked value
 * from .env.Land. Every Tier* var follows this same pattern — see
 * `Cocoon/Source/Bootstrap/Implementation/Cocoon/Main.ts` for the
 * full declare block.
 */
declare const __LandTier_Shim__: string;

/**
 * Resolved shim level: the build-time `__LandTier_Shim__` define when esbuild
 * substituted it, otherwise `"None"`. The `typeof` guard keeps an unbundled
 * import (node, vitest without the define, a stale build) from throwing
 * `ReferenceError` on the bare identifier.
 */
const Level: ShimLevel = (
	typeof __LandTier_Shim__ === "string" && __LandTier_Shim__.length > 0
		? __LandTier_Shim__
		: "None"
) as ShimLevel;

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
