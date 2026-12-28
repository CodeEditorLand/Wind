/**
 * # Wind/Test/RouteParity.test.ts: parity gate between Wind's Route manifest, Water Routes.json and Mountain Route.rs.
 *
 * @module Test/RouteParity
 *
 * ## Contract
 *
 * - `profiles cover Water, Mountain and land-config`: every `Profile/<name>` row
 *   in `Water/Target/Routes.json` (39), every `PROFILES` row in the Common-owned
 *   `Domain/Route/Profiles.rs` (39, re-exported by Mountain's `Route::Table`)
 *   and every profile in `Land/.vscode/land-config.json` (9) exists in Wind's
 *   `Profiles`; Wind's extras (`release-server`, `release-sidecar`,
 *   `release-minimal`) are preserved, never discarded.
 * - `overlays cover Water, Mountain and the overlay files`: every
 *   `Overlay/<name>` row in `Water/Target/Routes.json` (13), every `OVERLAYS`
 *   row in Common's `Domain/Route/Overlays.rs` (13, re-exported by Mountain)
 *   and every `.env.Land.*` file in `Land` (excluding `.Sample`) exists in
 *   Wind's `Overlays`; Wind's
 *   `Production.*` sibling overlays are preserved.
 * - `the 23 Mountain preset shapes match Wind RoutePresets`: for each
 *   `PRESETS` row in Common's `Domain/Route/Presets.rs` (23, re-exported by
 *   Mountain), `RoutePresets[name]` has the identical
 *   `Shell`/`Workbench`/`ExtensionHost`/`Transport`/`Compile`; Wind's extras
 *   `Legacy` and `Offline` are preserved.
 * - `RouteCatalog R1-R43 mirrors Water Routes.json`: the 43 route ids and
 *   shapes (`Shell`/`Workbench`/`ExtensionHost`/`Transport`/`Compile`) equal
 *   the Water `Route/<id>` rows; R17 is the only invalid route (refused naming
 *   the field) and every other catalog entry passes `ValidateRoute`.
 * - `built Target/Configuration/Route.js and RouteCatalog.js match the source`:
 *   the tables Sky binds to (`@codeeditorland/wind/Target/Configuration/...`)
 *   export the same `Profiles`/`Overlays`/`RoutePresets` keys and the same 43
 *   `RouteCatalog` shapes as the source modules.
 * - `every generated Water combination passes ValidateRoute`: all 120 valid
 *   combinations validate, only `VinegRPC`/`VinegRPCWeb` select
 *   `gRPCChannelClient`, and `LegacyEvents` is true only for the legacy `Sky`
 *   workbench on a Tauri channel transport (`SelectTransport`'s contract);
 *   every other combination retires the legacy bridge.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads the repository tree and the built `Target/Configuration` modules; it
 *   does not regenerate `Water/Target/Routes.json` (Water owns it).
 * - The gate reads Water's `Routes.json` when present and requires Wind to
 *   cover both Water and Mountain's 39 profiles.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath, pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import {
	Overlays,
	Profiles,
	RoutePresets,
	SelectTransport,
	ValidateRoute,
} from "../Source/Configuration/Route.js";

import { RouteCatalog } from "../Source/Configuration/RouteCatalog.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Wind = path.resolve(Here, "..");

const Element = path.resolve(Wind, "..");

const Land = path.resolve(Element, "..");

const CommonRouteTable = (Name: string): string =>
	path.join(
		Element,

		`Common/Configuration/Source/Domain/Route/${Name}.rs`,
	);

const WaterRoutes = path.join(Element, "Water/Target/Routes.json");

const LandConfig = path.join(Land, ".vscode/land-config.json");

function Table(Source: string, Name: string): string[][] {

	const At = Source.indexOf(`pub const ${Name}`);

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
			fs.readFileSync(CommonRouteTable("Profiles"), "utf8"),

			"Const",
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

		expect(Mountain.length, "Mountain PROFILES").toBe(39);

		expect(WaterNames.length, "Water profiles").toBe(39);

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
			fs.readFileSync(CommonRouteTable("Overlays"), "utf8"),

			"Const",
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

	it("the 23 Mountain preset shapes match Wind RoutePresets", () => {
		const Mountain = Table(
			fs.readFileSync(CommonRouteTable("Presets"), "utf8"),

			"Const",
		);

		expect(Mountain.length, "Mountain PRESETS").toBe(23);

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

		for (const ID of Object.keys(RouteCatalog)) {
			expect(ShapeOf(BuiltCatalog.RouteCatalog[ID]!.Shape), ID).toEqual(
				ShapeOf(RouteCatalog[ID]!.Shape),
			);
		}
	});

	it("every generated Water combination passes ValidateRoute", () => {
		const Blocks = fs
			.readFileSync(
				path.join(
					Element,

					"Mountain/Configuration/Generated/Water/Route.rs",
				),

				"utf8",
			)
			.split("\n    Row {")
			.slice(1)
			.map((Block) => Block.split("},")[0]!);

		const Field = (Block: string, Name: string): string =>
			new RegExp(`${Name}: "([^"]*)"`).exec(Block)?.[1] ?? "";

		let Seen = 0;

		let Web = 0;

		for (const Block of Blocks) {
			if (Field(Block, "Kind") !== "Combination") continue;

			Seen += 1;

			const Transport = Field(Block, "Transport");

			const Workbench = Field(Block, "Workbench");

			if (Transport === "VinegRPCWeb") Web += 1;

			const Shape = {
				Compile: Field(Block, "Compile")
					.split(",")
					.filter(Boolean) as any,

				ExtensionHost: Field(Block, "ExtensionHost") as any,

				Shell: Field(Block, "Shell") as any,

				Transport: Transport as any,

				Workbench: Field(Block, "Workbench") as any,
			};

			expect(ValidateRoute(Shape), Field(Block, "ID")).toEqual([]);

			const Selection = SelectTransport(Shape as any);

			const gRPC =
				Transport === "VinegRPC" || Transport === "VinegRPCWeb";

			const Legacy =
				Workbench === "Sky" &&
				(Transport === "TauriIPC" ||
					Transport === "TauriChannel" ||
					Transport === "TauriEvents");

			expect(Selection.LegacyEvents, Field(Block, "ID")).toBe(Legacy);

			if (gRPC) {
				expect(Selection.MainProcessService, Field(Block, "ID")).toBe(
					"gRPCChannelClient",
				);

				expect(Selection.Renderer, Field(Block, "ID")).toBe(Transport);
			} else {
				expect(
					Selection.MainProcessService,

					Field(Block, "ID"),
				).not.toBe("gRPCChannelClient");
			}
		}

		expect(Seen).toBe(120);

		expect(Web).toBe(24);
	});
});
