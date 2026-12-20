/**
 * # Wind/Test/RouteParity.test.ts: parity gate between Wind's Route manifest, Water Routes.json and Mountain Route.rs.
 *
 * @module Test/RouteParity
 *
 * ## Contract
 *
 * - `profiles cover Water, Mountain and land-config`: every `Profile/<name>` row
 *   in `Water/Target/Routes.json` (at least 35; currently 35), every `PROFILES` row in
 *   `Element/Mountain/Configuration/Source/Route.rs` (37) and every profile in
 *   `Land/.vscode/land-config.json` (9) exists in Wind's `Profiles`; Wind's
 *   extras (`release-server`, `release-sidecar`, `release-minimal`) are
 *   preserved, never discarded.
 * - `overlays cover Water, Mountain and the overlay files`: every
 *   `Overlay/<name>` row in `Water/Target/Routes.json` (13), every `OVERLAYS`
 *   row in `Mountain/.../Route.rs` (13) and every `.env.Land.*` file in `Land`
 *   (excluding `.Sample`) exists in Wind's `Overlays`; Wind's
 *   `Production.*` sibling overlays are preserved.
 * - `the 17 Mountain preset shapes match Wind RoutePresets`: for each
 *   `PRESETS` row in `Route.rs` (17), `RoutePresets[name]` has the identical
 *   `Shell`/`Workbench`/`ExtensionHost`/`Transport`/`Compile`; Wind's extras
 *   `Legacy`, `Offline` and the `IPC` alias of `Ipc` are preserved.
 * - `RouteCatalog R1-R43 mirrors Water Routes.json`: the 43 route ids and
 *   shapes (`Shell`/`Workbench`/`ExtensionHost`/`Transport`/`Compile`) equal
 *   the Water `Route/<id>` rows; R17 is the only invalid route (refused naming
 *   the field) and every other catalog entry passes `ValidateRoute`.
 * - `built Target/Configuration/Route.js and RouteCatalog.js match the source`:
 *   the tables Sky binds to (`@codeeditorland/wind/Target/Configuration/...`)
 *   export the same `Profiles`/`Overlays`/`RoutePresets` keys and the same 43
 *   `RouteCatalog` shapes as the source modules.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads the repository tree and the built `Target/Configuration` modules; it
 *   does not regenerate `Water/Target/Routes.json` (Water owns it).
 * - Water's `Routes.json` may lag Mountain by a profile (its counts say 35
 *   while `Route.rs` now lists 37); the gate requires Wind to cover both.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath, pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import {
	Overlays,
	Profiles,
	RoutePresets,
	ValidateRoute,
} from "../Source/Configuration/Route.js";

import { RouteCatalog } from "../Source/Configuration/RouteCatalog.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Wind = path.resolve(Here, "..");

const Element = path.resolve(Wind, "..");

const Land = path.resolve(Element, "..");

const MountainRoute = path.join(
	Element,

	"Mountain/Configuration/Source/Route.rs",
);

const WaterRoutes = path.join(Element, "Water/Target/Routes.json");

const LandConfig = path.join(Land, ".vscode/land-config.json");

function Table(Source: string, Name: string): string[][] {

	const Marker = `pub const ${Name}:`;

	const At = Source.indexOf(Marker);

	expect(At, `table ${Name}`).toBeGreaterThanOrEqual(0);

	const Start = Source.indexOf("= [", At) + 3;

	let Depth = 1;

	let End = Start;

	while (End < Source.length && Depth > 0) {
		if (Source[End] === "[") Depth += 1;

		if (Source[End] === "]") Depth -= 1;

		End += 1;
	}

	const Body = Source.slice(Start, End - 1)
		.split("\n")
		.map((Line) => Line.replace(/\/\/.*$/, ""))
		.join("\n");

	const Entries: string[] = [];

	let Level = 0;

	let EntryStart = -1;

	for (let Index = 0; Index < Body.length; Index += 1) {
		const Char = Body[Index];

		if (Char === "(") {
			if (Level === 0) EntryStart = Index;

			Level += 1;
		} else if (Char === ")") {
			Level -= 1;

			if (Level === 0 && EntryStart >= 0) {
				Entries.push(Body.slice(EntryStart, Index + 1));

				EntryStart = -1;
			}
		}
	}

	return Entries.map((Entry) =>
		Array.from(Entry.matchAll(/"([^"]*)"/g)).map((Match) => Match[1]!),
	);
}

interface WaterRow {
	readonly ID: string;

	readonly Kind: string;

	readonly Shell: string;

	readonly Workbench: string;

	readonly ExtensionHost: string;

	readonly Transport: string;

	readonly Compile: string;

	readonly Status: string;
}

function Water(): WaterRow[] {
	return JSON.parse(fs.readFileSync(WaterRoutes, "utf8")).rows as WaterRow[];
}

function ShapeOf(Entry: {
	readonly Shell?: string;
	readonly Workbench?: string;
	readonly ExtensionHost?: string;
	readonly Transport?: string;
	readonly Compile?: readonly string[];
}) {
	return {
		Compile: [...(Entry.Compile ?? [])].join(","),

		ExtensionHost: Entry.ExtensionHost,

		Shell: Entry.Shell,

		Transport: Entry.Transport,

		Workbench: Entry.Workbench,
	};
}

describe("Wind Route parity", () => {
	it("profiles cover Water, Mountain and land-config", () => {
		const Mountain = Table(
			fs.readFileSync(MountainRoute, "utf8"),
			"PROFILES",
		);

		const WaterNames = Water()
			.filter((Row) => Row.Kind === "Profile")
			.map((Row) => Row.ID.replace(/^Profile\//, ""));

		const Config = fs.readFileSync(LandConfig, "utf8");

		const ConfigNames = Array.from(
			Config.slice(
				Config.indexOf('"profiles"'),
				Config.indexOf('"templates"'),
			).matchAll(/^		"([^"]+)": \{/gm),
		).map((Match) => Match[1]!);

		expect(Mountain.length, "Mountain PROFILES").toBeGreaterThanOrEqual(35);

		expect(WaterNames.length, "Water profiles").toBeGreaterThanOrEqual(35);

		expect(
			ConfigNames.length,

			"land-config profiles",
		).toBeGreaterThanOrEqual(9);

		for (const Name of [
			...Mountain.map((Row) => Row[0]!),
			...WaterNames,
			...ConfigNames,
		]) {
			expect(Profiles[Name], `profile ${Name}`).toBeDefined();
		}

		for (const Extra of [
			"release-server",

			"release-sidecar",

			"release-minimal",
		]) {
			expect(Profiles[Extra], `extra profile ${Extra}`).toBeDefined();
		}
	});

	it("overlays cover Water, Mountain and the overlay files", () => {
		const Mountain = Table(
			fs.readFileSync(MountainRoute, "utf8"),

			"OVERLAYS",
		);

		const WaterNames = Water()
			.filter((Row) => Row.Kind === "Overlay")
			.map((Row) => Row.ID.replace(/^Overlay\//, ""));

		const DiskNames = fs
			.readdirSync(Land)
			.filter(
				(Name) =>
					Name.startsWith(".env.Land.") && !Name.endsWith(".Sample"),
			)
			.map((Name) => Name.replace(/^\.env\.Land\./, ""));

		expect(Mountain.length, "Mountain OVERLAYS").toBe(13);

		expect(WaterNames.length, "Water overlays").toBeGreaterThanOrEqual(13);

		for (const Name of [
			...Mountain.map((Row) => Row[0]!),
			...WaterNames,
			...DiskNames,
		]) {
			expect(Overlays[Name], `overlay ${Name}`).toBeDefined();
		}

		for (const Sibling of [
			"Production.Bundled",

			"Production.Diagnostics",

			"Production.Extensions",

			"Production.Telemetry",
		]) {
			expect(
				Overlays[Sibling],

				`sibling overlay ${Sibling}`,
			).toBeDefined();
		}
	});

	it("the 17 Mountain preset shapes match Wind RoutePresets", () => {
		const Mountain = Table(
			fs.readFileSync(MountainRoute, "utf8"),

			"PRESETS",
		);

		expect(Mountain.length, "Mountain PRESETS").toBe(17);

		for (const [
			Name,

			Shell,

			Workbench,

			ExtensionHost,

			Transport,

			Compile,
		] of Mountain) {
			const Preset = RoutePresets[Name!];

			expect(Preset, `preset ${Name}`).toBeDefined();

			expect(ShapeOf(Preset!), `preset ${Name}`).toEqual({
				Compile: Compile!,

				ExtensionHost,

				Shell,

				Transport,

				Workbench,
			});
		}

		for (const Extra of ["Legacy", "Offline", "IPC"]) {
			expect(RoutePresets[Extra], `extra preset ${Extra}`).toBeDefined();
		}

		expect(ShapeOf(RoutePresets["IPC"]!)).toEqual(
			ShapeOf(RoutePresets["Ipc"]!),
		);

		expect(RoutePresets["Offline"]?.Axes?.Offline).toBe(true);
	});

	it("RouteCatalog R1-R43 mirrors Water Routes.json", () => {
		const Routes = Water().filter((Row) => Row.Kind === "Route");

		expect(Routes.length, "Water routes").toBe(43);

		expect(Object.keys(RouteCatalog).sort()).toEqual(
			Routes.map((Row) => Row.ID).sort(),
		);

		for (const Row of Routes) {
			const Entry = RouteCatalog[Row.ID]!;

			expect(ShapeOf(Entry.Shape), Row.ID).toEqual({
				Compile: Row.Compile,

				ExtensionHost: Row.ExtensionHost,

				Shell: Row.Shell,

				Transport: Row.Transport,

				Workbench: Row.Workbench,
			});

			const Errors = ValidateRoute(Entry.Shape);

			if (Row.Status === "Invalid") {
				expect(Row.ID, "invalid route").toBe("R17");

				expect(Errors).toContain(
					"Workbench=Server requires Transport=ServerWS (got TauriIPC)",
				);
			} else {
				expect(Errors, Row.ID).toEqual([]);
			}
		}
	});

	it("built Target/Configuration Route.js and RouteCatalog.js match the source", async () => {
		const BuiltRoute: typeof import("../Source/Configuration/Route.js") =
			await import(
				pathToFileURL(path.join(Wind, "Target/Configuration/Route.js"))
					.href
			);

		const BuiltCatalog: typeof import("../Source/Configuration/RouteCatalog.js") =
			await import(
				pathToFileURL(
					path.join(Wind, "Target/Configuration/RouteCatalog.js"),
				).href
			);

		expect(Object.keys(BuiltRoute.Profiles).sort()).toEqual(
			Object.keys(Profiles).sort(),
		);

		expect(Object.keys(BuiltRoute.Overlays).sort()).toEqual(
			Object.keys(Overlays).sort(),
		);

		expect(Object.keys(BuiltRoute.RoutePresets).sort()).toEqual(
			Object.keys(RoutePresets).sort(),
		);

		expect(Object.keys(BuiltCatalog.RouteCatalog).sort()).toEqual(
			Object.keys(RouteCatalog).sort(),
		);

		for (const Id of Object.keys(RouteCatalog)) {
			expect(ShapeOf(BuiltCatalog.RouteCatalog[Id]!.Shape), Id).toEqual(
				ShapeOf(RouteCatalog[Id]!.Shape),
			);
		}
	});
});
