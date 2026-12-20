/**
 * # Wind/Test/ESBuildConfig.test.ts: ESBuild configuration boundary gate.
 *
 * @module Test/ESBuildConfig
 *
 * ## Contract
 *
 * - `Environment flags follow the exact strings`: `On` is true for
 *   `NODE_ENV=development` or `TAURI_ENV_DEBUG=true`, false otherwise; `Clean`,
 *   `Bundle` and `Compile` are true only for the exact string `"true"`.
 * - `BaseConfig carries the documented base options`: `format: "esm"`,
 *   `platform: "node"`, `target: "esnext"`, `outdir: "Configuration"`,
 *   `outbase: "Source/Configuration"`, `write: true`, `tsconfig:
 *   "tsconfig.json"`, loader `.json`/`.sh` copy, `bundle === Bundle`; dev
 *   `logLevel: "debug"`/`metafile`/`sourcemap`/`keepNames`/`legalComments:
 *   "inline"`/`drop: []`/`ignoreAnnotations: false`; prod `logLevel:
 *   "info"`/`minify`/`legalComments: "none"`/`drop: ["debugger","console"]`/
 *   `ignoreAnnotations: true`; one `Target` plugin.
 * - `TargetConfig layers the target build options`: `outdir: "Target"`,
 *   `platform: "browser"`, `outbase: "Source"`, `treeShaking: !On`, `define`
 *   from `ResolveDefines` (`__DEV__` `"true"`/`"false"`, `__LandTier_Shim__`
 *   `"None"`/`TierShim`), prod `drop: ["debugger","console"]` / dev `drop: []`,
 *   `entryPoints` from `@playform/build`'s `Entry` excluding
 *   `Source/Configuration/ESBuild/*`, `Source/ESBuild.ts` and
 *   `Source/Configuration/Defines.ts` (runtime `Source/Configuration/*.ts` such
 *   as `Defines.ts` stay), and no `Compile` plugin unless `Compile=true`.
 * - `CompileConfig replaces arrays and adds the Compile options`: `bundle:
 *   true`, `outbase: "Target"`, `tsconfig:
 *   "Configuration/tsconfig/Target/Compile.json"`, `plugins: []`,
 *   `allowOverwrite: true`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads configuration objects at test time; does not run an ESBuild pass.
 * - `PathConstant`/`BoundConstant` only re-export `node:path` `sep`/`posix`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const OriginalEnv = { ...process.env };

beforeEach(() => {
	vi.resetModules();

	for (const Key of [
		"NODE_ENV",

		"TAURI_ENV_DEBUG",

		"Clean",

		"Bundle",

		"Compile",
	]) {
		delete process.env[Key];
	}
});

afterEach(() => {
	process.env = { ...OriginalEnv };
});

async function LoadBase(): Promise<{
	Base: any;

	Environment: typeof import("../Source/Configuration/ESBuild/Constant/EnvironmentConstant.js");

	Path: typeof import("../Source/Configuration/ESBuild/Constant/PathConstant.js");
}> {
	const Environment =
		await import("../Source/Configuration/ESBuild/Constant/EnvironmentConstant.js");

	const Path =
		await import("../Source/Configuration/ESBuild/Constant/PathConstant.js");

	const { default: Base } =
		await import("../Source/Configuration/ESBuild/Config/BaseConfig.js");

	return { Base, Environment, Path };
}

describe("Wind ESBuild config", () => {
	it("Environment flags follow the exact strings", async () => {
		process.env["NODE_ENV"] = "development";

		let { Environment } = await LoadBase();

		expect(Environment.On).toBe(true);

		vi.resetModules();

		delete process.env["NODE_ENV"];

		process.env["TAURI_ENV_DEBUG"] = "true";

		({ Environment } = await LoadBase());

		expect(Environment.On).toBe(true);

		vi.resetModules();

		delete process.env["TAURI_ENV_DEBUG"];

		process.env["NODE_ENV"] = "production";

		process.env["Clean"] = "true";

		process.env["Bundle"] = "yes";

		process.env["Compile"] = "1";

		({ Environment } = await LoadBase());

		expect(Environment.On).toBe(false);

		expect(Environment.Clean).toBe(true);

		expect(Environment.Bundle).toBe(false);

		expect(Environment.Compile).toBe(false);
	});

	it("BaseConfig carries the documented base options", async () => {
		process.env["NODE_ENV"] = "production";

		process.env["Bundle"] = "true";

		const { Base, Path } = await LoadBase();

		expect(Path.sep).toBe(await import("node:path").then((M) => M.sep));

		expect(Base.format).toBe("esm");

		expect(Base.platform).toBe("node");

		expect(Base.target).toBe("esnext");

		expect(Base.outdir).toBe("Configuration");

		expect(Base.outbase).toBe("Source/Configuration");

		expect(Base.write).toBe(true);

		expect(Base.tsconfig).toBe("tsconfig.json");

		expect(Base.loader).toEqual({ ".json": "copy", ".sh": "copy" });

		expect(Base.bundle).toBe(true);

		expect(Base.logLevel).toBe("info");

		expect(Base.minify).toBe(true);

		expect(Base.metafile).toBe(false);

		expect(Base.sourcemap).toBe(false);

		expect(Base.keepNames).toBe(false);

		expect(Base.legalComments).toBe("none");

		expect(Base.drop).toEqual(["debugger", "console"]);

		expect(Base.ignoreAnnotations).toBe(true);

		expect(Base.plugins.map((P: any) => P.name)).toEqual(["Target"]);

		vi.resetModules();

		process.env["NODE_ENV"] = "development";

		const { Base: Dev } = await LoadBase();

		expect(Dev.logLevel).toBe("debug");

		expect(Dev.minify).toBe(false);

		expect(Dev.metafile).toBe(true);

		expect(Dev.sourcemap).toBe(true);

		expect(Dev.keepNames).toBe(true);

		expect(Dev.legalComments).toBe("inline");

		expect(Dev.drop).toEqual([]);

		expect(Dev.ignoreAnnotations).toBe(false);
	});

	it("TargetConfig layers the target build options", async () => {
		process.env["NODE_ENV"] = "production";

		const { default: TargetConfig } =
			await import("../Source/Configuration/ESBuild/Config/TargetConfig.js");

		const Current: any = {
			entryPoints: [
				"Source/Preload.ts",

				"Source/Configuration/Defines.ts",

				"Source/Configuration/ESBuild/Target.ts",
			],

			plugins: [],
		};

		const Merged = await TargetConfig(Current);

		expect(Merged.outdir).toBe("Target");

		expect(Merged.platform).toBe("browser");

		expect(Merged.outbase).toBe("Source");

		expect(Merged.treeShaking).toBe(true);

		expect(Merged.drop).toEqual(["debugger", "console"]);

		expect(Merged.define?.["__DEV__"]).toBe("false");

		expect(Merged.define?.["__LandTier_Shim__"]).toBe('"None"');

		expect(Merged.entryPoints).toEqual(["Source/Preload.ts"]);

		expect((Merged.plugins ?? []).map((P: any) => P.name)).toEqual([
			"Target",
		]);

		vi.resetModules();

		process.env["NODE_ENV"] = "development";

		const { default: DevTargetConfig } =
			await import("../Source/Configuration/ESBuild/Config/TargetConfig.js");

		const Dev = await DevTargetConfig(Current);

		expect(Dev.treeShaking).toBe(false);

		expect(Dev.drop).toEqual([]);

		expect(Dev.define?.["__DEV__"]).toBe("true");

		process.env["TierShim"] = "Proxy";

		vi.resetModules();

		const { default: ShimTargetConfig } =
			await import("../Source/Configuration/ESBuild/Config/TargetConfig.js");

		const Shimmed = await ShimTargetConfig(Current);

		expect(Shimmed.define?.["__LandTier_Shim__"]).toBe('"Proxy"');
	});

	it("CompileConfig replaces arrays and adds the Compile options", async () => {
		process.env["NODE_ENV"] = "production";

		const { default: CompileConfig } =
			await import("../Source/Configuration/ESBuild/Config/CompileConfig.js");

		const Merged = await CompileConfig({
			entryPoints: ["Source/Configuration/Defines.ts"],

			plugins: [],
		} as any);

		expect(Merged.bundle).toBe(true);

		expect(Merged.outbase).toBe("Target");

		expect(Merged.tsconfig).toBe(
			"Configuration/tsconfig/Target/Compile.json",
		);

		expect(Merged.plugins).toEqual([]);

		expect((Merged as any).allowOverwrite).toBe(true);
	});
});
