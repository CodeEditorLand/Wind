/**
 * # Wind/Source/Configuration/ESBuild/Config/CompileConfig.ts: Compile-build ESBuild options layered over the target config.
 *
 * @module Configuration/ESBuild/Config/CompileConfig
 *
 * @category Config
 *
 * ## Contract
 *
 * - Default export `(Current) -> Promise<BuildOptions>`: merges `await TargetConfig(Current)` with `bundle: true`, `outbase: "Target"`, `tsconfig: "Configuration/tsconfig/Target/Compile.json"`, `plugins: []` and `allowOverwrite: true`.
 * - `MUST` replace arrays rather than concatenate them (`deepmergeCustom({ mergeArrays: false })`), so `plugins: []` clears the target's `Compile` plugin.
 *
 * ## Limits
 *
 * - Does not validate `Current`; it is forwarded to `TargetConfig` unchanged.
 * - Imports `deepmerge-ts` with a top-level `await`, so the module has asynchronous evaluation.
 */
import type { BuildOptions } from "esbuild";

import TargetConfig from "./TargetConfig.js";

/** Array-replacing deep merge; `plugins: []` below discards the target config's plugins. */
const Merge = (await import("deepmerge-ts")).deepmergeCustom({
	mergeArrays: false,
});

/**
 * Merge the target options with the Compile overrides; `allowOverwrite` lets repeated Compile passes overwrite prior output.
 */
export default async (Current: BuildOptions): Promise<BuildOptions> =>
	(await Merge(await TargetConfig(Current), {
		bundle: true,
		outbase: "Target",
		tsconfig: "Configuration/tsconfig/Target/Compile.json",
		plugins: [],
		allowOverwrite: true,
	} as any)) as BuildOptions;
