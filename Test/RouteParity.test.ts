/**
 * # Wind/Test/RouteParity.test.ts: route manifest behavior over generated projections.
 *
 * @module Test/RouteParity
 *
 * ## Contract
 *
 * - `profiles cover generated projections and land-config`: every generated
 *   `Profiles` row and `ProfileRoutes` row shares the same key set; each
 *   profile resolves through `ResolveRoute` to a `Route` that passes
 *   `ValidateRoute`, and every profile declared in `Land/.vscode/land-config.json`
 *   exists in the generated `Profiles` and `ProfileRoutes` maps.
 * - `overlays cover generated projections and the overlay files`: every
 *   generated `Overlays` row carries its `Body.Name`, `Flavor`,
 *   `ProductFlavor` and `Tiers` delta; every `.env.Land.*` file in `Land`
 *   (excluding `.Sample`) exists in generated `Overlays`; an overlay that
 *   implies a preset resolves to a `RoutePresets` entry.
 * - `generated RoutePresets resolve and validate`: every generated
 *   `RoutePresets` row has a shape that resolves through `ResolveRoute` and
 *   passes `ValidateRoute`; the representative `Legacy`, `Offline` and `IPC`
 *   rows exist and `Offline` carries `Axes.Offline`.
 * - `generated RouteCatalog rows carry valid bodies and statuses`: every
 *   generated `RouteCatalog` key matches its `Body.ID`, has non-empty
 *   `Title`/`Notes` and a known `Status`; all shapes validate except the
 *   canonical R17 server shape, which is refused naming the field.
 * - `representative validation and transport behavior hold`: the mirrored
 *   `ValidateRoute` rules (R17 server transport, TauriIPC shell, Electron shell,
 *   ExtensionHost=None compile, Server compile, ServerWS workbench, Offline
 *   server) and the `SelectTransport` selections (Sky/Static/Legacy/Server/
 *   GroveWeb/VinegRPC/VinegRPCWeb/Electron/Offline) are preserved.
 * - `built Target/Configuration Route.js and RouteCatalog.js match the source`:
 *   the modules Sky binds to export the same `Profiles`/`Overlays`/
 *   `RoutePresets` keys and the same `RouteCatalog` row `Body.Shape` values as
 *   the source modules.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Assert behavior over Wind's generated route projections; it does not parse
 *   sibling Rust route tables (their parity/freshness is owned by the canonical
 *   `Common::Domain::Route` renderer and `Maintain Codegen Route`) and does
 *   not regenerate any route table.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import {
	Overlays,
	ProfileRoutes,
	Profiles,
	ResolveRoute,
	RoutePresets,
	SelectTransport,
	ValidateRoute,
} from "../Source/Configuration/Route.js";
import { RouteCatalog } from "../Source/Configuration/RouteCatalog.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Wind = path.resolve(Here, "..");

const Element = path.resolve(Wind, "..");

const Land = path.resolve(Element, "..");

const LandConfig = path.join(Land, ".vscode/land-config.json");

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
	it("profiles cover generated projections and land-config", () => {
		const ProfileNames = Object.keys(Profiles);

		expect(ProfileNames.length, "generated Profiles").toBeGreaterThan(0);

		expect(Object.keys(ProfileRoutes).sort(), "ProfileRoutes keys").toEqual(
			ProfileNames.slice().sort(),
		);

		const Config = JSON.parse(fs.readFileSync(LandConfig, "utf8"));

		const ConfigNames: string[] = Object.keys(Config.profiles ?? {});

		expect(ConfigNames.length, "land-config profiles").toBeGreaterThan(0);

		for (const Name of ProfileNames) {
			expect(Profiles[Name], `profile ${Name}`).toBeDefined();

			expect(ProfileRoutes[Name], `profile route ${Name}`).toBeDefined();

			expect(Profiles[Name]!.Body.Profile, `profile ${Name}`).toBe(Name);

			const Route = ResolveRoute({
				LandProfile: Name,

				LandVariant: "Mountain",
			});

			expect(ValidateRoute(Route), `profile ${Name}`).toEqual([]);
		}

		for (const Name of ConfigNames) {
			expect(Profiles[Name], `land-config profile ${Name}`).toBeDefined();

			expect(ProfileRoutes[Name], `land-config profile ${Name}`).toBeDefined();
		}

		for (const Extra of [
			"release-server",

			"release-sidecar",

			"release-minimal",
		]) {
			expect(Profiles[Extra], `extra profile ${Extra}`).toBeDefined();
		}
	});

	it("overlays cover generated projections and the overlay files", () => {
		const OverlayNames = Object.keys(Overlays);

		expect(OverlayNames.length, "generated Overlays").toBeGreaterThan(0);

		const DiskNames = fs
			.readdirSync(Land)
			.filter(
				(Name) =>
					Name.startsWith(".env.Land.") && !Name.endsWith(".Sample"),
			)
			.map((Name) => Name.replace(/^\.env\.Land\./, ""));

		for (const Name of OverlayNames) {
			const Row = Overlays[Name]!.Body;

			expect(Row.Name, `overlay key ${Name}`).toBe(Name);

			expect(Array.isArray(Row.Flavor), `${Name} Flavor`).toBe(true);

			expect(typeof Row.ProductFlavor, `${Name} ProductFlavor`).toBe(
				"string",
			);

			expect(typeof Row.Tiers, `${Name} Tiers`).toBe("object");

			if (Row.Preset !== undefined) {
				expect(
					RoutePresets[Row.Preset],
					`overlay ${Name} preset ${Row.Preset}`,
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
			expect(Overlays[Sibling], `sibling overlay ${Sibling}`).toBeDefined();
		}
	});

	it("generated RoutePresets resolve and validate", () => {
		const PresetNames = Object.keys(RoutePresets);

		expect(PresetNames.length, "generated RoutePresets").toBeGreaterThan(0);

		for (const Name of PresetNames) {
			const Body = RoutePresets[Name]!.Body;

			expect(Body.Name, `preset key ${Name}`).toBe(Name);

			expect(
				ValidateRoute(ResolveRoute({ LandRoute: Name })),
				`preset ${Name}`,
			).toEqual([]);
		}

		for (const Extra of ["Legacy", "Offline", "IPC"]) {
			expect(RoutePresets[Extra], `extra preset ${Extra}`).toBeDefined();
		}

		expect(RoutePresets["Offline"]?.Body.Axes?.Offline).toBe(true);
	});

	it("generated RouteCatalog rows carry valid bodies and statuses", () => {
		const CatalogIDs = Object.keys(RouteCatalog);

		expect(CatalogIDs.length, "generated RouteCatalog").toBeGreaterThan(0);

		for (const ID of CatalogIDs) {
			const Entry = RouteCatalog[ID]!.Body;

			expect(Entry.ID, `catalog key ${ID}`).toBe(ID);

			expect(Entry.Title.trim().length, ID).toBeGreaterThan(0);

			expect(Entry.Notes.trim().length, ID).toBeGreaterThan(0);

			expect(
				["wired", "renderer", "declared", "legacy", "deprecated"],
				ID,
			).toContain(Entry.Status);

			if (ID === "R17") {
				expect(ValidateRoute(Entry.Shape), "R17").toEqual([
					"Workbench=Server requires Transport=ServerWS (got TauriIPC)",
				]);
			} else {
				expect(ValidateRoute(Entry.Shape), ID).toEqual([]);
			}
		}
	});

	it("representative validation and transport behavior hold", () => {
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

		expect(ValidateRoute(RouteCatalog["R17"]!.Body.Shape), "R17").toEqual([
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
			expect(
				ShapeOf(BuiltCatalog.RouteCatalog[ID]!.Body.Shape),

				ID,
			).toEqual(ShapeOf(RouteCatalog[ID]!.Body.Shape));
		}
	});
});
