/**
 * # Wind/Source/Configuration/ESBuild/Config/BaseConfig.ts: base ESBuild options shared by the Wind target builds.
 *
 * @module Configuration/ESBuild/Config/BaseConfig
 *
 * @category Config
 *
 * ## Contract
 *
 * - Exports one `BuildOptions` object with `format: "esm"`, `platform: "node"`, `target: "esnext"`, `outdir: "Configuration"`, `outbase: "Source/Configuration"`, `write: true`, `tsconfig: "tsconfig.json"`, `bundle: Environment.Bundle` and `loader` copying `.json` and `.sh`.
 * - Development mode (`Environment.On`): `logLevel: "debug"`, `metafile`, `sourcemap`, `keepNames`, `legalComments: "inline"`, no `drop`, `ignoreAnnotations: false`.
 * - Release mode: `logLevel: "info"`, `minify`, `drop: ["debugger", "console"]`, `ignoreAnnotations: true`, no sourcemap or metafile.
 * - The single `Target` plugin, when `Environment.Clean` is true, removes `outdir` recursively on start and logs any removal error to `console.log`.
 *
 * ## Limits
 *
 * - Does not set `entryPoints` or `define`; `TargetConfig` adds those.
 * - Does not surface a failed clean: the error is logged and the build continues.
 */
import type { BuildOptions } from "esbuild";

import * as Environment from "../Constant/EnvironmentConstant.js";

/**
 * Base ESBuild configuration, cast to `BuildOptions` because `bundle`, `ignoreAnnotations` and the plugin's untyped `setup` are not all checked.
 */
export default {
	color: true,

	format: "esm",

	logLevel: Environment.On ? "debug" : "info",

	metafile: Environment.On,

	minify: !Environment.On,

	outdir: "Configuration",

	platform: "node",

	target: "esnext",

	tsconfig: "tsconfig.json",

	write: true,

	legalComments: Environment.On ? "inline" : "none",

	bundle: Environment.Bundle,

	assetNames: "Asset/[name]-[hash]",

	sourcemap: Environment.On,

	drop: Environment.On ? [] : ["debugger", "console"],

	ignoreAnnotations: !Environment.On,

	keepNames: Environment.On,

	plugins: [
		{
			name: "Target",

			// @ts-ignore
			setup({ onStart, initialOptions: { outdir } }) {
				switch (true) {
					case Environment.Clean === true:
						onStart(async () => {
							try {
								outdir
									? await (
											await import("node:fs/promises")
										).rm(outdir, {
											recursive: true,
										})
									: {};
							} catch (_Error) {
								console.log(_Error);
							}
						});

						break;

					default:
						break;
				}
			},
		},
	],

	outbase: "Source/Configuration",

	loader: {
		".json": "copy",

		".sh": "copy",
	},
} as unknown as BuildOptions;
