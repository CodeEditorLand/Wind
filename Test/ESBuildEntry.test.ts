/**
 * # Wind/Test/ESBuildEntry.test.ts: stage-1 build config and ESBuild barrels gate.
 *
 * @module Test/ESBuildEntry
 *
 * ## Contract
 *
 * - `Source/ESBuild.ts release options`: `bundle: false`, `format: "esm"`,
 *   `platform: "node"`, `outbase: "Source/Configuration"`, `outdir:
 *   "Configuration"`, loader `.json`/`.sh` copy, `logLevel: "silent"`, `minify`,
 *   `drop: ["debugger"]`, `ignoreAnnotations: true`, `keepNames: false`,
 *   `legalComments: "none"`, `sourcemap: false`, `metafile: Meta`, `target:
 *   "esnext"`, `tsconfig: "tsconfig.json"`, `write: true`, one `Target`
 *   plugin, and `sep`/`posix` exported.
 * - `Source/ESBuild.ts development options`: `logLevel: "debug"`, `minify:
 *   false`, `drop: []`, `keepNames: true`, `ignoreAnnotations: false`,
 *   `legalComments: "inline"`, `sourcemap: true`.
 * - `Source/ESBuild.ts Meta and Clean flags`: `Meta=true` sets `metafile: true`;
 *   `Clean=true` makes the `Target` plugin register an `onStart` that removes
 *   the configured `outdir`; `Clean=false` registers no `onStart`.
 * - `ESBuild barrels re-export the same constants and configs`: `index.ts`,
 *   `Wind.ts` and `Target.ts` export `On`/`Clean`/`Bundle`/`Compile`, `sep`/
 *   `posix`, the identical `BaseConfig` object, and `TargetConfig`/
 *   `CompileConfig`; `Target.ts` also exports the `Environment` namespace.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Does not run an ESBuild pass; the `Clean` plugin is exercised against a
 *   scratch directory under `TMPDIR`.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const OriginalEnv = { ...process.env };

beforeEach(() => {
	vi.resetModules();

	for (const Key of [
		"NODE_ENV",
		"TAURI_ENV_DEBUG",
		"Clean",
		"Meta",
		"Bundle",
		"Compile",
	]) {
		delete process.env[Key];
	}
});

afterEach(() => {
	process.env = { ...OriginalEnv };
});

describe("Wind ESBuild entry and barrels", () => {
	it("Source/ESBuild.ts release options", async () => {
		process.env["NODE_ENV"] = "production";

		const Mod: any = await import("../Source/ESBuild.js");

		const Options = Mod.default;

		expect(Options.bundle).toBe(false);

		expect(Options.format).toBe("esm");

		expect(Options.platform).toBe("node");

		expect(Options.outbase).toBe("Source/Configuration");

		expect(Options.outdir).toBe("Configuration");

		expect(Options.loader).toEqual({ ".json": "copy", ".sh": "copy" });

		expect(Options.logLevel).toBe("silent");

		expect(Options.minify).toBe(true);

		expect(Options.metafile).toBe(false);

		expect(Options.drop).toEqual(["debugger"]);

		expect(Options.ignoreAnnotations).toBe(true);

		expect(Options.keepNames).toBe(false);

		expect(Options.legalComments).toBe("none");

		expect(Options.sourcemap).toBe(false);

		expect(Options.target).toBe("esnext");

		expect(Options.tsconfig).toBe("tsconfig.json");

		expect(Options.write).toBe(true);

		expect(Options.plugins.map((P: any) => P.name)).toEqual(["Target"]);

		expect(typeof Mod.sep).toBe("string");

		expect(typeof Mod.posix.join).toBe("function");
	});

	it("Source/ESBuild.ts development options", async () => {
		process.env["NODE_ENV"] = "development";

		const Mod: any = await import("../Source/ESBuild.js");

		const Options = Mod.default;

		expect(Options.logLevel).toBe("debug");

		expect(Options.minify).toBe(false);

		expect(Options.drop).toEqual([]);

		expect(Options.keepNames).toBe(true);

		expect(Options.ignoreAnnotations).toBe(false);

		expect(Options.legalComments).toBe("inline");

		expect(Options.sourcemap).toBe(true);
	});

	it("Source/ESBuild.ts Meta and Clean flags", async () => {
		process.env["NODE_ENV"] = "production";

		process.env["Meta"] = "true";

		const Mod: any = await import("../Source/ESBuild.js");

		expect(Mod.default.metafile).toBe(true);

		const Plugin = Mod.default.plugins[0];

		const NoClean: Array<() => unknown> = [];

		Plugin.setup({
			initialOptions: { outdir: "Configuration" },

			onStart: (Callback: () => unknown) => NoClean.push(Callback),
		});

		expect(NoClean.length).toBe(0);

		vi.resetModules();

		process.env["Clean"] = "true";

		const CleanMod: any = await import("../Source/ESBuild.js");

		const CleanPlugin = CleanMod.default.plugins[0];

		const Dir = fs.mkdtempSync(path.join(os.tmpdir(), "wind-esbuild-clean-"));

		fs.writeFileSync(path.join(Dir, "a.txt"), "x");

		const Starts: Array<() => unknown> = [];

		CleanPlugin.setup({
			initialOptions: { outdir: Dir },

			onStart: (Callback: () => unknown) => Starts.push(Callback),
		});

		expect(Starts.length).toBe(1);

		await Starts[0]?.();

		expect(fs.existsSync(Dir)).toBe(false);
	});

	it("ESBuild barrels re-export the same constants and configs", async () => {
		process.env["NODE_ENV"] = "production";

		const Direct: any = await import(
			"../Source/Configuration/ESBuild/Config/BaseConfig.js"
		);

		const Index: any = await import(
			"../Source/Configuration/ESBuild/index.js"
		);

		const Wind: any = await import(
			"../Source/Configuration/ESBuild/Wind.js"
		);

		const Target: any = await import(
			"../Source/Configuration/ESBuild/Target.js"
		);

		for (const Barrel of [Index, Wind]) {
			expect(typeof Barrel.On).toBe("boolean");

			expect(typeof Barrel.Clean).toBe("boolean");

			expect(typeof Barrel.Bundle).toBe("boolean");

			expect(typeof Barrel.Compile).toBe("boolean");

			expect(typeof Barrel.sep).toBe("string");

			expect(typeof Barrel.posix.join).toBe("function");

			expect(Barrel.BaseConfig).toBe(Direct.default);

			expect(typeof Barrel.TargetConfig).toBe("function");

			expect(typeof Barrel.CompileConfig).toBe("function");
		}

		expect(typeof Target.sep).toBe("string");

		expect(typeof Target.posix.join).toBe("function");

		expect(Target.BaseConfig).toBe(Direct.default);

		expect(typeof Target.TargetConfig).toBe("function");

		expect(typeof Target.CompileConfig).toBe("function");

		expect(typeof Target.Environment.On).toBe("boolean");

		expect(typeof Target.Environment.Clean).toBe("boolean");

		expect(Target.Environment.On).toBe(false);
	});
});
