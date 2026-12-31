/**
 * # Wind/Test/RouteParity.test.ts: parity gate between Wind's Route manifest,
 * Common Domain/Route tables and Mountain route vocabulary.
 *
 * @module Test/RouteParity
 *
 * ## Contract
 *
 * - `profiles cover Common Domain/Route and land-config`: every profile row
 *   in the Common-owned `Domain/Route/Profiles.rs` (48, re-exported by
 *   Mountain's `Route::Table`) and every profile in
 *   `Land/.vscode/land-config.json` (9) exists in Wind's `Profiles`; every
 *   Common profile's preset target exists in Common `PRESETS` and Wind's
 *   `RoutePresets`; Wind's extras (`release-server`, `release-sidecar`,
 *   `release-minimal`) are preserved, never discarded.
 * - `overlays cover Common Domain/Route and the overlay files`: every overlay
 *   row in Common's `Domain/Route/Overlays.rs` (17, re-exported by Mountain)
 *   and every `.env.Land.*` file in `Land` (excluding `.Sample`) exists in
 *   Wind's `Overlays`; every overlay that implies a preset (`Some(preset)`)
 *   resolves to a Wind `RoutePresets` entry; Wind's `Production.*` sibling
 *   overlays are preserved.
 * - `the 23 Common preset shapes match Wind RoutePresets`: for each `PRESETS`
 *   row in Common's `Domain/Route/Presets.rs` (23, re-exported by Mountain),
 *   `RoutePresets[name]` has the identical
 *   `Shell`/`Workbench`/`ExtensionHost`/`Transport`/`Compile`, resolves
 *   through `ResolveRoute` and passes `ValidateRoute`; Wind's extras
 *   `Legacy` and `Offline` are preserved.
 * - `transport vocabulary and validation mirror Mountain Route`: reads
 *   Mountain `Route/Dimension/Transport/As_Str.rs` and
 *   `Route/Resolution/Validate.rs` for the transport spellings Wind mirrors
 *   (`ServerWS`, `TauriIPC`, `TauriChannel`, `TauriEvents`,
 *   `WebSocketDirect`, `VinegRPC`, `VinegRPCWeb`, `ElectronIPC`, `None`)
 *   and the shared invariant fields; representative `ValidateRoute` and
 *   `SelectTransport` assertions over Wind's presets and `RouteCatalog` pin
 *   the mirrored rules (including R17's refused server shape).
 * - `built Target/Configuration Route.js and RouteCatalog.js match the source`:
 *   the tables Sky binds to (`@codeeditorland/wind/Target/Configuration/...`)
 *   export the same `Profiles`/`Overlays`/`RoutePresets` keys and the same 43
 *   `RouteCatalog` shapes as the source modules.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads the repository tree and the built `Target/Configuration` modules; it
 *   does not regenerate any route table.
 * - Does not read the retired generated `Route.rs` table
 *   combination grid or the deleted `Water/Target/Routes.json` ledger;
 *   `Common::Domain::Route` presets/profiles/overlays and Mountain
 *   `Route/Resolution/Validate.rs` are the route owners, and the `R1`-`R43`
 *   catalog stays Wind's own `RouteCatalog` (gated by
 *   `Test/RouteFamilies.test.ts`).
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath, pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import {
	Overlays,
	Profiles,
	ProfileRoutes,
	ResolveRoute,
	RoutePresets,
	SelectTransport,
	ShellVariants,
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

const MountainRouteSource = (Relative: string): string =>
	path.join(
		Element,

		`Mountain/Configuration/Source/Route/${Relative}`,
	);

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
	it("profiles cover Common Domain/Route and land-config", () => {
		const CommonProfiles = Table(
			fs.readFileSync(CommonRouteTable("Profiles"), "utf8"),

			"Const",
		);

		const CommonPresets = Table(
			fs.readFileSync(CommonRouteTable("Presets"), "utf8"),

			"Const",
		);

		const PresetNames = new Set(CommonPresets.map((Row) => Row[0]!));

		const Config = fs.readFileSync(LandConfig, "utf8");

		const ConfigNames = Array.from(
			Config.slice(
				Config.indexOf('"profiles"'),

				Config.indexOf('"templates"'),
			).matchAll(/^		"([^"]+)": \{/gm),
		).map((Match) => Match[1]!);

		expect(CommonProfiles.length, "Common PROFILES").toBe(48);

		expect(Object.keys(Profiles).length, "Wind Profiles").toBe(CommonProfiles.length);

		expect(
			Object.keys(ProfileRoutes).length,
			"Wind ProfileRoutes",
		).toBe(CommonProfiles.length);

		expect(CommonPresets.length, "Common PRESETS").toBe(23);

		expect(
			ConfigNames.length,

			"land-config profiles",
		).toBeGreaterThanOrEqual(9);

		for (const [Name, Preset] of CommonProfiles) {
			expect(Profiles[Name!], `profile ${Name}`).toBeDefined();

			expect(
				ProfileRoutes[Name!],
				`profile route ${Name}`,
			).toBeDefined();

			expect(
				PresetNames.has(Preset!),

				`profile ${Name} preset ${Preset}`,
			).toBe(true);

			expect(RoutePresets[Preset!], `preset ${Preset}`).toBeDefined();
		}

		for (const Name of ConfigNames) {
			expect(
				Profiles[Name],

				`land-config profile ${Name}`,
			).toBeDefined();
		}

		for (const Extra of [
			"release-server",

			"release-sidecar",

			"release-minimal",
		]) {
			expect(Profiles[Extra], `extra profile ${Extra}`).toBeDefined();
		}
	});

	it("overlays cover Common Domain/Route and the overlay files", () => {
		const CommonOverlays = Table(
			fs.readFileSync(CommonRouteTable("Overlays"), "utf8"),

			"Const",
		);

		const DiskNames = fs
			.readdirSync(Land)
			.filter(
				(Name) =>
					Name.startsWith(".env.Land.") && !Name.endsWith(".Sample"),
			)
			.map((Name) => Name.replace(/^\.env\.Land\./, ""));

		expect(CommonOverlays.length, "Common OVERLAYS").toBe(17);

		expect(Object.keys(Overlays).length, "Wind Overlays").toBe(
			CommonOverlays.length,
		);

		for (const [Name, Preset] of CommonOverlays) {
			expect(Overlays[Name!], `overlay ${Name}`).toBeDefined();

			if (Preset !== undefined) {
				expect(
					RoutePresets[Preset],

					`overlay ${Name} preset ${Preset}`,
				).toBeDefined();
			}
		}

		for (const Name of DiskNames) {
			expect(Overlays[Name], `disk overlay ${Name}`).toBeDefined();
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

	it("the 23 Common preset shapes match Wind RoutePresets", () => {
		expect(Object.keys(ShellVariants).length, "canonical shell variants").toBe(10);
		const CommonPresets = Table(
			fs.readFileSync(CommonRouteTable("Presets"), "utf8"),

			"Const",
		);

		expect(CommonPresets.length, "Common PRESETS").toBe(23);

		for (const [
			Name,

			Shell,

			Workbench,

			ExtensionHost,

			Transport,

			Compile,
		] of CommonPresets) {
			const Preset = RoutePresets[Name!];

			expect(Preset, `preset ${Name}`).toBeDefined();

			expect(ShapeOf(Preset!), `preset ${Name}`).toEqual({
				Compile: Compile!,

				ExtensionHost,

				Shell,

				Transport,

				Workbench,
			});

			expect(
				ValidateRoute(ResolveRoute({ LandRoute: Name! })),

				`preset ${Name}`,
			).toEqual([]);
		}

		for (const Extra of ["Legacy", "Offline", "IPC"]) {
			expect(RoutePresets[Extra], `extra preset ${Extra}`).toBeDefined();
		}

		expect(RoutePresets["Offline"]?.Axes?.Offline).toBe(true);
	});

	it("transport vocabulary and validation mirror Mountain Route", () => {
		const AsStr = fs.readFileSync(
			MountainRouteSource("Dimension/Transport/As_Str.rs"),

			"utf8",
		);

		const Validate = fs.readFileSync(
			MountainRouteSource("Resolution/Validate.rs"),

			"utf8",
		);

		for (const Transport of [
			"ServerWS",

			"TauriIPC",

			"TauriChannel",

			"TauriEvents",

			"WebSocketDirect",

			"VinegRPC",

			"VinegRPCWeb",

			"ElectronIPC",

			"None",
		]) {
			expect(AsStr, Transport).toContain(`"${Transport}"`);
		}

		for (const Field of [
			"Workbench::Enum::Enum::Server",

			"Workbench::Enum::Enum::RemoteWeb",

			"Workbench::Enum::Enum::None",

			"Shell::Enum::Enum::Electron",

			"Transport::Enum::Enum::ServerWS",

			"Transport::Enum::Enum::TauriEvents",

			"Transport::Enum::Enum::VinegRPCWeb",

			"Transport::Enum::Enum::WebSocketDirect",

			"Transport::Enum::Enum::ElectronIPC",
		]) {
			expect(Validate, Field).toContain(Field);
		}

		for (const Preset of [
			"Server",

			"ServerBrowser",

			"ServerNode",

			"Remote",

			"Static",

			"IPC",

			"Sky",

			"Legacy",

			"Minimal",

			"Headless",

			"HeadlessWorker",

			"Grove",

			"GroveWeb",

			"VinegRPC",

			"VinegRPCWeb",

			"Electron",

			"Offline",
		]) {
			expect(
				ValidateRoute(ResolveRoute({ LandRoute: Preset })),

				Preset,
			).toEqual([]);
		}

		const Server = ResolveRoute({ LandRoute: "Server" });

		const Static = ResolveRoute({ LandRoute: "Static" });

		const Sky = ResolveRoute({ LandRoute: "Sky" });

		const Legacy = ResolveRoute({ LandRoute: "Legacy" });

		expect(
			ValidateRoute({ ...Server, Transport: "TauriIPC" }),

			"R17 server transport",
		).toEqual([
			"Workbench=Server requires Transport=ServerWS (got TauriIPC)",
		]);

		expect(ValidateRoute(RouteCatalog["R17"]!.Shape), "R17").toEqual([
			"Workbench=Server requires Transport=ServerWS (got TauriIPC)",
		]);

		expect(
			ValidateRoute({ ...Static, Shell: "Browser" }),

			"TauriIPC shell",
		).toEqual(["Transport=TauriIPC requires Shell=Tauri (got Browser)"]);

		expect(
			ValidateRoute({
				...ResolveRoute({ LandRoute: "Electron" }),

				Transport: "None",
			}),

			"Electron shell",
		).toEqual(["Shell=Electron requires Transport=ElectronIPC (got None)"]);

		expect(
			ValidateRoute({ ...Static, Compile: ["Static", "ExtensionHost"] }),

			"ExtensionHost=None compile",
		).toEqual([
			"ExtensionHost=None forbids Compile including ExtensionHost or ExtensionHostWorker",
		]);

		expect(
			ValidateRoute({ ...Server, Compile: ["Static"] }),

			"Server compile",
		).toEqual(["Workbench=Server requires Compile including Server"]);

		expect(
			ValidateRoute({ ...Static, Transport: "ServerWS" }),

			"ServerWS workbench",
		).toEqual([
			"Transport=ServerWS requires Workbench=Server|RemoteWeb (got Static)",
		]);

		expect(
			ValidateRoute({
				...Server,

				Axes: {
					Hosts: "Single",

					Offline: true,

					Windows: "Single",

					Workspace: "Single",
				},
			}),

			"Offline server",
		).toEqual([
			"Axes.Offline requires Shell=Browser|Tauri and Workbench=Bundled|Static (got Shell=Tauri, Workbench=Server)",
		]);

		expect(SelectTransport(Sky), "Sky").toEqual({
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriChannel",
		});

		expect(SelectTransport(Static), "Static").toEqual({
			LegacyEvents: false,

			MainProcessService: "TauriChannelClient",

			Renderer: "TauriChannel",
		});

		expect(SelectTransport(Legacy), "Legacy").toEqual({
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriEvents",
		});

		expect(SelectTransport(Server), "Server").toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ServerWS",
		});

		expect(
			SelectTransport(ResolveRoute({ LandRoute: "GroveWeb" })),

			"GroveWeb",
		).toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "WebSocketDirect",
		});

		expect(
			SelectTransport(ResolveRoute({ LandRoute: "VinegRPC" })),

			"VinegRPC",
		).toEqual({
			LegacyEvents: false,

			MainProcessService: "gRPCChannelClient",

			Renderer: "VinegRPC",
		});

		expect(
			SelectTransport(ResolveRoute({ LandRoute: "VinegRPCWeb" })),

			"VinegRPCWeb",
		).toEqual({
			LegacyEvents: false,

			MainProcessService: "gRPCChannelClient",

			Renderer: "VinegRPCWeb",
		});

		expect(
			SelectTransport(ResolveRoute({ LandRoute: "Electron" })),

			"Electron",
		).toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ElectronIPC",
		});

		expect(
			SelectTransport(ResolveRoute({ LandRoute: "Offline" })),

			"Offline",
		).toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "None",
		});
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
});