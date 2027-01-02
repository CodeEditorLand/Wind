/**
 * # Wind/Test/RouteFamilies.test.ts: R1-R50 route catalog and family renderer plans gate.
 *
 * @module Test/RouteFamilies
 *
 * ## Contract
 *
 * - `RouteCatalog preserves every generated route`: every generated catalog
 *   key is present and unique, each entry has a `Title`, `Status` and `Notes`
 *   naming the Mountain/Rest contract, and each entry's shape validates
 *   (`ValidateRoute` empty with its axes; R17's canonical server shape is the
 *   one refused row).
 * - `every catalogued route resolves through the single Route manifest`:
 *   `ResolveRoute({ LandRoute: id })` returns the catalog `Shell`/`Workbench`/
 *   `ExtensionHost`/`Transport`/`Compile`/`Axes` with `Name === id`.
 * - `remote family selects ServerWS and no Wind renderer` (R12/R20/R28/R38):
 *   `Renderer: "ServerWS"`, `Bridge: "ServerWS"`, `MainProcessService: "None"`,
 *   `Remote: true`, `Headless: false`.
 * - `embedded and minimal family selects the TauriChannelClient` (R30/R31/
 *   R39/R44): `Renderer: "TauriChannel"`, `Bridge: "TauriChannelClient"`,
 *   `Embedded: true`.
 * - `headless family has no window` (R33/R34): `Headless: true`,
 *   `Renderer: "ServerWS"`, `Bridge: "ServerWS"`, `MainProcessService: "None"`.
 * - `multi-window/workspace/host family carries its axis` (R35/R36/R37/R16):
 *   `Windows`/`Workspace`/`Hosts` are `"Multi"`, `Bridge: "TauriChannelClient"`.
 * - `offline/PWA family carries the Offline axis` (R40): `Offline: true`,
 *   `Renderer: "None"`, `Bridge: "None"`, `Embedded: false`.
 * - `WebSocketDirect family selects the direct WS renderer` (R15):
 *   `Renderer: "WebSocketDirect"`, `Bridge: "WebSocketDirect"`.
 * - `family presets resolve and validate`: `Embedded`, `Minimal`, `Headless`,
 *   `Worker`, `Offline` presets resolve valid routes.
 * - `non-debug-mountain profiles carry their route surface and tier behavior`:
 *   `debug-server` R2, `debug-static` R4, `debug-ipc` R44, `debug-embedded` R30,
 *   `debug-minimal` R31, `debug-headless` R33, `debug-worker` R10,
 *   `debug-remote` R12 and `debug-electron` R7 resolve their route `Name`,
 *   surface/renderer plan and `ExtensionHost` tier; explicit `LandRoute` and
 *   `TierExtensionHost` keep precedence.
 * - `axis invariants are refused naming the field`: Offline with a non
 *   bundled/static workbench, Multi window/workspace with Shell Node, Multi
 *   hosts with `ExtensionHost=None`, and `WebSocketDirect` with Shell Node.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Gates Wind's route manifest consumption and renderer plan; Mountain's
 *   route branches and Rest flavours are recorded in catalog `Notes` and the
 *   standard, not exercised here.
 */

import { describe, expect, it } from "vitest";

import {
	ProfileRoutes,
	Profiles,
	RendererPlan,
	ResolveRoute,
	RoutePresets,
	TierOf,
	ValidateRoute,
} from "../Source/Configuration/Route.js";
import { RouteCatalog } from "../Source/Configuration/RouteCatalog.js";

const IDs = Object.keys(RouteCatalog).sort();

const DefaultAxes = {
	Hosts: "Single",

	Offline: false,

	Windows: "Single",

	Workspace: "Single",
} as const;

function RouteOf(ID: string) {
	return ResolveRoute({ LandRoute: ID });
}

describe("Wind R1-R50 route families", () => {
	it("RouteCatalog preserves every generated route", () => {
		expect(IDs.length, "generated catalog rows").toBeGreaterThan(0);

		const Seen = new Set<string>();

		for (const ID of IDs) {
			const Entry = RouteCatalog[ID]!.Body;

			expect(Entry.ID, ID).toBe(ID);

			expect(Seen.has(Entry.ID), ID).toBe(false);

			Seen.add(Entry.ID);

			expect(Entry.Title.trim().length, ID).toBeGreaterThan(0);

			expect(Entry.Notes.trim().length, ID).toBeGreaterThan(0);

			expect(
				["wired", "renderer", "declared", "legacy", "deprecated"],

				ID,
			).toContain(Entry.Status);

			const Axes = { ...DefaultAxes, ...(Entry.Axes ?? {}) };

			// R17 is the one catalog route with an invalid shape
			// (`Workbench=Server` with `Transport=TauriIPC`); it is preserved and
			// must be refused naming the field.
			if (ID === "R17") {
				expect(ValidateRoute({ ...Entry.Shape, Axes }), ID).toEqual([
					"Workbench=Server requires Transport=ServerWS (got TauriIPC)",
				]);
			} else {
				expect(ValidateRoute({ ...Entry.Shape, Axes }), ID).toEqual([]);
			}
		}
	});

	it("every catalogued route resolves through the single Route manifest", () => {
		for (const ID of IDs) {
			const Entry = RouteCatalog[ID]!.Body;

			if (ID === "R17") {
				expect(() => RouteOf(ID), ID).toThrow(
					/Workbench=Server requires Transport=ServerWS/,
				);

				continue;
			}

			const Route = RouteOf(ID);

			expect(Route.Name, ID).toBe(ID);

			expect(Route.Shell, ID).toBe(Entry.Shape.Shell);

			expect(Route.Workbench, ID).toBe(Entry.Shape.Workbench);

			expect(Route.ExtensionHost, ID).toBe(Entry.Shape.ExtensionHost);

			expect(Route.Transport, ID).toBe(Entry.Shape.Transport);

			expect(Route.Compile, ID).toEqual(Entry.Shape.Compile);

			expect(Route.Axes, ID).toEqual({
				...DefaultAxes,
				...(Entry.Axes ?? {}),
			});
		}
	});

	it("remote family selects ServerWS and no Wind renderer", () => {
		for (const ID of ["R12", "R20", "R38"]) {
			const Plan = RendererPlan(RouteOf(ID));

			expect(Plan.Renderer, ID).toBe("ServerWS");

			expect(Plan.Bridge, ID).toBe("ServerWS");

			expect(Plan.MainProcessService, ID).toBe("None");

			expect(Plan.Remote, ID).toBe(true);

			expect(Plan.Headless, ID).toBe(false);

			expect(Plan.LegacyEvents, ID).toBe(false);
		}
	});

	it("embedded and minimal family selects the TauriChannelClient", () => {
		for (const ID of ["R30", "R31", "R39", "R44"]) {
			const Plan = RendererPlan(RouteOf(ID));

			expect(Plan.Renderer, ID).toBe("TauriChannel");

			expect(Plan.Bridge, ID).toBe("TauriChannelClient");

			expect(Plan.Embedded, ID).toBe(true);

			expect(Plan.Remote, ID).toBe(false);

			expect(Plan.LegacyEvents, ID).toBe(false);
		}
	});

	it("headless family has no window", () => {
		for (const ID of ["R33", "R34"]) {
			const Plan = RendererPlan(RouteOf(ID));

			expect(Plan.Headless, ID).toBe(true);

			expect(Plan.Renderer, ID).toBe("WebSocketDirect");

			expect(Plan.Bridge, ID).toBe("WebSocketDirect");

			expect(Plan.MainProcessService, ID).toBe("None");

			expect(Plan.Windows, ID).toBe("Single");
		}
	});

	it("multi-window/workspace/host family carries its axis", () => {
		expect(RendererPlan(RouteOf("R35")).Windows).toBe("Multi");

		expect(RendererPlan(RouteOf("R35")).Workspace).toBe("Single");

		expect(RendererPlan(RouteOf("R36")).Workspace).toBe("Multi");

		expect(RendererPlan(RouteOf("R36")).Windows).toBe("Single");

		expect(RendererPlan(RouteOf("R37")).Hosts).toBe("Multi");

		expect(RendererPlan(RouteOf("R16")).Hosts).toBe("Multi");

		for (const ID of ["R16", "R35", "R36", "R37"]) {
			const Plan = RendererPlan(RouteOf(ID));

			expect(Plan.Bridge, ID).toBe("TauriChannelClient");

			expect(Plan.Renderer, ID).toBe("TauriChannel");
		}
	});

	it("offline/PWA family carries the Offline axis", () => {
		const Plan = RendererPlan(RouteOf("R40"));

		expect(Plan.Offline).toBe(true);

		expect(Plan.Renderer).toBe("None");

		expect(Plan.Bridge).toBe("None");

		expect(Plan.Embedded).toBe(false);

		expect(Plan.Headless).toBe(false);

		expect(RouteOf("R40").Shell).toBe("Browser");

		expect(RouteOf("R40").Workbench).toBe("Bundled");

		expect(RendererPlan(RouteOf("R1")).Offline).toBe(false);
	});

	it("WebSocketDirect family selects the direct WS renderer", () => {
		const Plan = RendererPlan(RouteOf("R15"));

		expect(Plan.Renderer).toBe("WebSocketDirect");

		expect(Plan.Bridge).toBe("WebSocketDirect");

		expect(Plan.MainProcessService).toBe("None");

		expect(Plan.LegacyEvents).toBe(false);

		expect(RouteOf("R15").ExtensionHost).toBe("CocoonNode");

		expect(RouteOf("R6").ExtensionHost).toBe("GroveWASM");

		expect(RouteOf("R18").ExtensionHost).toBe("GroveWASM");
	});

	it("family presets resolve and validate", () => {
		for (const Preset of [
			"Embedded",

			"Minimal",

			"Headless",

			"Worker",

			"Offline",
		]) {
			expect(RoutePresets[Preset], Preset).toBeDefined();

			expect(
				ValidateRoute(ResolveRoute({ LandRoute: Preset })),

				Preset,
			).toEqual([]);
		}

		expect(
			RendererPlan(ResolveRoute({ LandRoute: "Headless" })).Headless,
		).toBe(true);

		expect(
			RendererPlan(ResolveRoute({ LandRoute: "Minimal" })).Embedded,
		).toBe(true);

		expect(RendererPlan(ResolveRoute({ LandRoute: "Worker" })).Bridge).toBe(
			"TauriChannelClient",
		);
	});

	it("axis invariants are refused naming the field", () => {
		expect(() =>
			ResolveRoute({ LandOffline: "true", LandRoute: "Server" }),
		).toThrow(/Axes\.Offline requires Shell=Browser\|Tauri/);

		expect(() =>
			ResolveRoute({ LandRoute: "Headless", LandWindows: "Multi" }),
		).toThrow(/Axes\.Windows=Multi requires a windowed Shell/);

		expect(() =>
			ResolveRoute({ LandRoute: "Headless", LandWorkspace: "Multi" }),
		).toThrow(/Axes\.Workspace=Multi requires a windowed Shell/);

		expect(() =>
			ResolveRoute({ LandHosts: "Multi", LandRoute: "Minimal" }),
		).toThrow(/Axes\.Hosts=Multi requires ExtensionHost != None/);

		expect(() =>
			ResolveRoute({
				LandCompile: "Desktop",

				LandExtensionHost: "ServerNode",

				LandShell: "Electron",

				LandTransport: "WebSocketDirect",

				LandWorkbench: "Desktop",
			}),
		).toThrow(
			/Transport=WebSocketDirect requires Shell=Browser\|Tauri\|Node/,
		);

		expect(
			ValidateRoute({
				Axes: {
					Hosts: "Multi",
					Offline: true,
					Windows: "Single",
					Workspace: "Single",
				},

				Compile: ["Static", "ExtensionHost"],

				ExtensionHost: "CocoonNode",

				Shell: "Tauri",

				Transport: "TauriChannel",

				Workbench: "Bundled",
			}),
		).toEqual([]);
	});

	it("non-debug-mountain profiles carry their route surface and tier behavior", () => {
		const Cases: ReadonlyArray<{
			Profile: string;

			Route: string;

			Workbench: string;

			Shell: string;

			Renderer: string;

			Bridge: string;

			MainProcessService: string;

			Headless: boolean;

			Embedded: boolean;

			Remote: boolean;

			ExtensionHost: string;

			ExtensionHostTier: string;
		}> = [
			{
				Bridge: "ServerWS",
				Embedded: false,
				ExtensionHost: "ServerNode",
				ExtensionHostTier: "Process",
				Headless: false,
				MainProcessService: "None",
				Profile: "debug-server",
				Remote: false,
				Renderer: "ServerWS",
				Route: "R2",
				Shell: "Tauri",
				Workbench: "Server",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: false,
				ExtensionHost: "None",
				ExtensionHostTier: "Disabled",
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-static",
				Remote: false,
				Renderer: "TauriChannel",
				Route: "R4",
				Shell: "Tauri",
				Workbench: "Static",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: true,
				ExtensionHost: "CocoonNode",
				ExtensionHostTier: "Process",
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-ipc",
				Remote: false,
				Renderer: "TauriChannel",
				Route: "R44",
				Shell: "Tauri",
				Workbench: "Bundled",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: true,
				ExtensionHost: "CocoonNode",
				ExtensionHostTier: "Process",
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-embedded",
				Remote: false,
				Renderer: "TauriChannel",
				Route: "R30",
				Shell: "Tauri",
				Workbench: "Bundled",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: true,
				ExtensionHost: "None",
				ExtensionHostTier: "Disabled",
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-minimal",
				Remote: false,
				Renderer: "TauriChannel",
				Route: "R31",
				Shell: "Tauri",
				Workbench: "Embedded",
			},
			{
				Bridge: "ServerWS",
				Embedded: false,
				ExtensionHost: "ServerNode",
				ExtensionHostTier: "Process",
				Headless: true,
				MainProcessService: "None",
				Profile: "debug-headless",
				Remote: false,
				Renderer: "ServerWS",
				Route: "R33",
				Shell: "Node",
				Workbench: "Server",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: false,
				ExtensionHost: "WebWorker",
				ExtensionHostTier: "Process",
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-worker",
				Remote: false,
				Renderer: "TauriChannel",
				Route: "R10",
				Shell: "Tauri",
				Workbench: "Static",
			},
			{
				Bridge: "ServerWS",
				Embedded: false,
				ExtensionHost: "ServerNode",
				ExtensionHostTier: "Process",
				Headless: false,
				MainProcessService: "None",
				Profile: "debug-remote",
				Remote: true,
				Renderer: "ServerWS",
				Route: "R12",
				Shell: "Tauri",
				Workbench: "RemoteWeb",
			},
			{
				Bridge: "ElectronIPC",
				Embedded: false,
				ExtensionHost: "CocoonNode",
				ExtensionHostTier: "Process",
				Headless: false,
				MainProcessService: "None",
				Profile: "debug-electron",
				Remote: false,
				Renderer: "ElectronIPC",
				Route: "R7",
				Shell: "Electron",
				Workbench: "Sky",
			},
		];

		expect(
			Object.keys(ProfileRoutes).length,

			"generated profile route count",
		).toBeGreaterThan(0);

		expect(Object.keys(ProfileRoutes).sort(), "ProfileRoutes keys").toEqual(
			Object.keys(Profiles).sort(),
		);

		for (const Case of Cases) {
			expect(
				ProfileRoutes[Case.Profile]?.Body.RouteID,

				Case.Profile,
			).toBe(Case.Route);

			const Route = ResolveRoute({
				LandProfile: Case.Profile,

				LandVariant: "Mountain",
			});

			const Plan = RendererPlan(Route);

			expect(Route.Name, Case.Profile).toBe(Case.Route);

			expect(Route.Shell, Case.Profile).toBe(Case.Shell);

			expect(Route.Workbench, Case.Profile).toBe(Case.Workbench);

			expect(Route.ExtensionHost, Case.Profile).toBe(Case.ExtensionHost);

			expect(Plan.Renderer, Case.Profile).toBe(Case.Renderer);

			expect(Plan.Bridge, Case.Profile).toBe(Case.Bridge);

			expect(Plan.MainProcessService, Case.Profile).toBe(
				Case.MainProcessService,
			);

			expect(Plan.Headless, Case.Profile).toBe(Case.Headless);

			expect(Plan.Embedded, Case.Profile).toBe(Case.Embedded);

			expect(Plan.Remote, Case.Profile).toBe(Case.Remote);

			expect(TierOf(Route, "ExtensionHost"), Case.Profile).toBe(
				Case.ExtensionHostTier,
			);

			expect(ValidateRoute(Route), Case.Profile).toEqual([]);
		}

		// An explicit LandRoute keeps precedence over the profile route id.
		expect(
			ResolveRoute({
				LandProfile: "debug-ipc",

				LandRoute: "Sidecar",
			}).Name,
		).toBe("Sidecar");

		// An explicit TierExtensionHost still wins over the route-inherent tier.
		expect(
			TierOf(
				ResolveRoute({
					LandProfile: "debug-ipc",

					TierExtensionHost: "Disabled",
				}),

				"ExtensionHost",
			),
		).toBe("Disabled");
	});
});
