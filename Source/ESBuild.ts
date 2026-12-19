/**
 * # Wind/Source/ESBuild.ts: esbuild configuration for Wind's build-time scripts
 *
 * @module ESBuild
 *
 * ## Contract
 *
 * - `Clean`, `Meta`, `On`: flags read from `Clean`, `Meta`, `NODE_ENV` and `TAURI_ENV_DEBUG`.
 * - `default`: `BuildOptions` with `bundle: false`, `format: "esm"`, `platform: "node"`, `outdir: "Configuration"`, `outbase: "Source/Configuration"`; minifies, drops `debugger` and strips legal comments only when `On` is false.
 * - `Target` plugin: when `Clean` is true, removes `outdir` recursively in `onStart`; a removal error is logged and the build continues.
 * - `sep`, `posix`: re-exported from `node:path` through top-level await.
 *
 * ## Limits
 *
 * - Does not type-check; `tsconfig.json` supplies types and esbuild strips them.
 * - Does not fail the build when `outdir` cleanup fails.
 */

import type { BuildOptions } from "esbuild";

/** Delete the output directory before each build when the `Clean` environment variable is `"true"`. */
export const Clean = process.env["Clean"] === "true";

/** Emit the esbuild metafile when the `Meta` environment variable is `"true"`. */
export const Meta = process.env["Meta"] === "true";

/** True in development builds (`NODE_ENV=development` or `TAURI_ENV_DEBUG=true`); turns on debug-oriented output. */
export const On =
	process.env["NODE_ENV"] === "development" ||
	process.env["TAURI_ENV_DEBUG"] === "true";

/** esbuild options for the Wind build scripts; debug output and sourcemaps follow `On`. */
export default {
	assetNames: "Asset/[name]-[hash]",

	bundle: false,

	color: true,

	drop: On ? [] : ["debugger"],

	format: "esm",

	ignoreAnnotations: !On,

	keepNames: On,

	legalComments: On ? "inline" : "none",

	loader: {
		".json": "copy",

		".sh": "copy",
	},

	logLevel: On ? "debug" : "silent",

	metafile: Meta,

	minify: !On,

	outbase: "Source/Configuration",

	outdir: "Configuration",

	platform: "node",

	plugins: [
		{
			name: "Target",

			// @ts-ignore
			setup({ onStart, initialOptions: { outdir } }) {
				switch (true) {
					case Clean === true:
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

	sourcemap: On,

	target: "esnext",

	tsconfig: "tsconfig.json",

	write: true,
} satisfies BuildOptions as BuildOptions;

/** Node path separator and POSIX path helpers, re-exported for sibling build scripts. */
export const { sep, posix } = await import("node:path");
