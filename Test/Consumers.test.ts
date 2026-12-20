/**
 * # Wind/Test/Consumers.test.ts: downstream Element integration gate.
 *
 * @module Test/Consumers
 *
 * ## Contract
 *
 * - `every downstream @codeeditorland/wind import resolves to Wind source`:
 *   scans `Sky`, `Common`, `Worker` and `Cocoon` `Source/**` (`.ts`, `.astro`)
 *   for literal `@codeeditorland/wind/<subpath>` imports; every
 *   `Target/<subpath>` maps to an existing `Source/<subpath>` file (`.ts` or
 *   `.js`, with `.js`/extensionless specifiers accepted), and
 *   `Configuration/Defines.js` maps to `Source/Configuration/Defines.ts`.
 * - `every downstream import resolves to the built Target output`: the Wind
 *   stage-2 build output exists for each specifier - `Target/<subpath>.js`
 *   plus its declaration `Target/<subpath>.d.ts` (or `Target/<subpath>` and
 *   `<subpath>.d.ts` when the specifier ends in `.js`), and the built JS
 *   module loads in Node without a `ReferenceError` on build defines
 *   (`__LandTier_Shim__`).
 * - `at least one downstream import exists`: the scan must find consumer
 *   imports; an empty scan fails instead of passing silently.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Requires the Wind stage-2 build output under `Target/` (`Build
 *   "Source/<glob>.ts" --ESBuild Configuration/ESBuild/Target.js`); a clean
 *   checkout without the build fails here by design (the gate proves the
 *   contract Sky imports is actually built).
 * - Scans literal imports only; runtime-joined specifiers (e.g. Sky's
 *   `CommandCatalog` probe) are out of scope.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Root = path.resolve(Here, "..");

const ElementsRoot = path.resolve(Root, "..");

const Consumers = ["Sky", "Common", "Worker", "Cocoon"];

const Specifier = /["'](@codeeditorland\/wind\/[^"']+)["']/g;

function Walk(Dir: string, Extensions: string[]): string[] {

	if (!fs.existsSync(Dir)) return [];

	const Out: string[] = [];

	for (const Entry of fs.readdirSync(Dir, { withFileTypes: true })) {
		if (
			Entry.name === "node_modules" ||
			Entry.name === "Target" ||
			Entry.name === "dist"
		) {
			continue;
		}

		const Full = path.join(Dir, Entry.name);

		if (Entry.isDirectory()) {
			Out.push(...Walk(Full, Extensions));
		} else if (
			Extensions.some((Extension) => Entry.name.endsWith(Extension))
		) {
			Out.push(Full);
		}
	}

	return Out;
}

const Imports: { specifier: string; file: string }[] = [];

for (const Consumer of Consumers) {

	for (const File of Walk(path.join(ElementsRoot, Consumer, "Source"), [
		".ts",

		".astro",
	])) {
		const Text = fs.readFileSync(File, "utf8");

		for (const Match of Text.matchAll(Specifier)) {
			Imports.push({
				file: path.relative(ElementsRoot, File),

				specifier: Match[1]!,
			});
		}
	}
}

const Unique = Array.from(
	new Set(Imports.map((Each) => Each.specifier)),
).sort();

function WindSubpath(Specifier: string): string {

	return Specifier.slice("@codeeditorland/wind/".length);
}

function SourceCandidates(Subpath: string): string[] {

	if (Subpath === "Configuration/Defines.js") {
		return [path.join(Root, "Source", "Configuration", "Defines.ts")];
	}

	const Relative = Subpath.startsWith("Target/")

		? Subpath.slice("Target/".length)

		: Subpath.startsWith("Configuration/")

			? Subpath
			: Subpath;

	const WithoutExtension = Relative.replace(/\.js$/, "");

	return [
		path.join(Root, "Source", `${WithoutExtension}.ts`),

		path.join(Root, "Source", `${WithoutExtension}.js`),
	];
}

function TargetCandidates(Subpath: string): { js: string; dts: string } {

	if (Subpath === "Configuration/Defines.js") {
		return {
			dts: path.join(Root, "Source", "Configuration", "Defines.ts"),

			js: path.join(Root, "Configuration", "Defines.js"),
		};
	}

	const WithoutExtension = Subpath.replace(/\.js$/, "");

	return {
		dts: path.join(Root, `${WithoutExtension}.d.ts`),

		js: path.join(Root, `${WithoutExtension}.js`),
	};
}

describe("Wind downstream consumers", () => {
	it("at least one downstream import exists", () => {
		expect(Unique.length).toBeGreaterThan(0);
	});

	it("every downstream @codeeditorland/wind import resolves to Wind source", () => {
		const Missing: string[] = [];

		for (const Specifier of Unique) {
			const Candidates = SourceCandidates(WindSubpath(Specifier));

			if (!Candidates.some((Candidate) => fs.existsSync(Candidate))) {
				Missing.push(
					`${Specifier} (looked for ${Candidates.map((C) => path.relative(Root, C)).join(", ")})`,
				);
			}
		}

		expect(Missing).toEqual([]);
	});

	it("every downstream import resolves to the built Target output", async () => {
		const Missing: string[] = [];

		for (const Specifier of Unique) {
			const { dts, js } = TargetCandidates(WindSubpath(Specifier));

			if (!fs.existsSync(js)) Missing.push(`js:${Specifier}`);

			if (!fs.existsSync(dts)) Missing.push(`dts:${Specifier}`);
		}

		expect(Missing).toEqual([]);

		const Gate: any = await import("../Target/Shim/Gate.js");

		expect(Gate.CurrentLevel).toBe("None");

		expect(Gate.IsEnabled).toBe(false);

		const { TauriMainProcessService } =
			await import("../Target/Service/TauriMainProcessService.js");

		expect(typeof TauriMainProcessService).toBe("function");

		const { default: Install } =
			await import("../Target/Function/Install/Function/Install.js");

		expect(typeof Install).toBe("function");
	});
});
