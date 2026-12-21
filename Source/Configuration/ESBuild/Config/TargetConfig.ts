/**
 * # Wind/Source/Configuration/ESBuild/Config/TargetConfig.ts: Target-build ESBuild options merged over the base config.
 *
 * @module Configuration/ESBuild/Config/TargetConfig
 *
 * @category Config
 *
 * ## Contract
 *
 * - Default export `targetConfig(Current) -> Promise<BuildOptions>`: deep-merges `BaseConfig` with `outdir: "Target"`, `platform: "browser"`, `outbase: "Source"`, `treeShaking: !Environment.On` and `define: ResolveDefines(process.env)`; `drop` is inherited from `BaseConfig` (empty in dev, `["debugger", "console"]` otherwise) and not re-added, because `deepmerge` concatenates arrays.
 * - `entryPoints` comes from `@playform/build/Target/Function/Entry.js` default export called with `(Current, ["Source/Configuration/ESBuild/*", "Source/ESBuild.ts", "Source/Configuration/Defines.ts"])`: build-only ESBuild config scripts and the build-time define resolver are excluded from the Target output (the define vocabulary is resolved by the build configs from `Configuration/Defines.js`), while runtime modules under `Source/Configuration` (`Route.ts`, `RouteCatalog.ts`) are compiled into `Target/Configuration/` because `Service/**`/`Shim/**` import them at runtime.
 * - When `Environment.Compile` is true, appends a `Compile` plugin whose `onEnd` runs the `Build` exec for every `.js` output with `--ESBuild Configuration/ESBuild/Target/Compile.js --TypeScript Configuration/tsconfig/Target/Compile.json`; otherwise `plugins` is `[]`.
 * - `MUST` deep-merge `Current.plugins` into the compile plugin list so a caller's plugins survive.
 *
 * ## Limits
 *
 * - Does not await the `Build` exec started in `onEnd`; failures there are not observed.
 * - Does not validate the `metafile` passed to `onEnd`: a build without a metafile iterates nothing.
 * - Returns the merged object cast to `BuildOptions`, so the shape is not checked at compile time.
 *
 * Because: the define vocabulary comes from `Common/.../Build/Define.rs` (`ResolveDefines`) and is shared with Sky's astro config and Cocoon.
 */
import { deepmerge } from "deepmerge-ts";
import type { BuildOptions } from "esbuild";

import { ResolveDefines } from "../../Defines.js";
import * as Environment from "../Constant/EnvironmentConstant.js";
import BaseConfig from "./BaseConfig.js";

/**
 * Merge the base config with Target-specific options, entry points and the optional `Compile` plugin.
 */
export default async function targetConfig(
	Current: BuildOptions,
): Promise<BuildOptions> {
	const merged = deepmerge(BaseConfig, {
		// The define vocabulary is generated from `Common/.../Build/Define.rs`
		// (`ResolveDefines`), shared with Sky's astro config and Cocoon.
		define: {
			...ResolveDefines(process.env),

			// Build-time shim level (`TierShim`), read by `Shim/Gate.ts`.
			// Defaults to `"None"`; `"Proxy" | "Replace" | "Own" | "Preempt"`
			// enables the shim gate.
			__LandTier_Shim__: JSON.stringify(
				process.env["TierShim"] ?? "None",
			),
		},
		entryPoints: (
			await import("@playform/build/Target/Function/Entry.js")
		).default(Current, [
			"Source/Configuration/ESBuild/*",

			"Source/ESBuild.ts",

			"Source/Configuration/Defines.ts",
		]),
		outbase: "Source",
		outdir: "Target",
		platform: "browser",
		plugins: Environment.Compile
			? deepmerge(Current.plugins || [], [
					{
						name: "Compile",
						setup({ onEnd }: any) {
							onEnd(async ({ metafile }: any) => {
								const _Output = metafile?.outputs;

								for (const Output in _Output) {
									if (
										Object.prototype.hasOwnProperty.call(
											_Output,

											Output,
										)
									) {
										if (Output.endsWith(".js")) {
											(
												await import("@playform/build/Target/Function/Exec.js")
											).default(
												`Build '${Output}' \
											--ESBuild Configuration/ESBuild/Target/Compile.js \
											--TypeScript Configuration/tsconfig/Target/Compile.json`,
											);
										}
									}
								}
							});
						},
					},
				])
			: [],
		treeShaking: !Environment.On,
	});

	return merged as unknown as BuildOptions;
}
