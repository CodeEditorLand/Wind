/**
 * # Wind/Test/VariantProfiles.test.ts: non-debug-mountain profile variant gate.
 *
 * @module Test/VariantProfiles
 *
 * ## Contract
 *
 * - `ProfileRoutes covers the nine named profiles and their siblings`: the
 *   Server R2, Static R4, IPC R44, Electron R7, Worker R10, Remote R12,
 *   Embedded R30, Minimal R31 and Headless R33 profiles plus the
 *   production/release siblings (`ServerNode` R1, `Sky` R45, `VinegRPC` R47,
 *   `VinegRPCWeb` R48) map to their Common route ids, and every mapped profile
 *   resolves with that `Name` and `ValidateRoute` empty.
 * - `profile surfaces select their renderer family`: each profile's
 *   `SelectTransport`/`RendererPlan` reports the route family bridge
 *   (`ServerWS` for R2/R12/R33, `ElectronIPC` for R7, `TauriChannelClient` for
 *   R4/R10/R30/R31/R44), `LegacyEvents: false`, and the expected
 *   `Headless`/`Embedded`/`Remote` flags; a headless profile refuses a window
 *   renderer through `CreateRendererRegistry`.
 * - `profile tiers follow the route when not overridden`: the `ExtensionHost`
 *   tier is `Disabled` for the no-extension-host profiles (R4/R31) and
 *   `Process` otherwise; explicit `TierExtensionHost`, `TierShim` and overlay
 *   deltas still win.
 * - `runtime WindRoute reflects the selected profile`: importing the Route
 *   module under `LandProfile=debug-remote` yields `WindRoute.Name === "R12"`
 *   with `Remote: true`; under `LandProfile=debug-headless` yields
 *   `WindRoute.Name === "R33"` with `Headless: true`.
 * - `runtime bridge retires legacy sky:// events for a vanilla profile`: under
 *   `LandProfile=debug-ipc`, `TauriMainProcessService` `listen` returns a
 *   no-op disposable and registers no Tauri listener.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Gates Wind's profile → surface/route/tier behavior; Mountain's route
 *   branches and Rest flavours are recorded in `RouteCatalog` notes and the
 *   variant coverage audit, not exercised here.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
	ProfileRoutes,
	Profiles,
	RendererPlan,
	ResolveRoute,
	SelectTransport,
	TierOf,
	ValidateRoute,
} from "../Source/Configuration/Route.js";
import { CreateRendererRegistry } from "../Source/Service/RendererRegistry.js";

const OriginalEnv = { ...process.env };

afterEach(() => {
	process.env = { ...OriginalEnv };

	delete (globalThis as any).__LandTiers;

	delete (globalThis as any).window;

	vi.restoreAllMocks();

	vi.resetModules();
});

const NamedProfiles = [
	["debug-server", "R2"],

	["debug-static", "R4"],

	["debug-ipc", "R44"],

	["debug-electron", "R7"],

	["debug-worker", "R10"],

	["debug-remote", "R12"],

	["debug-embedded", "R30"],

	["debug-minimal", "R31"],

	["debug-headless", "R33"],
] as const;

const Siblings = [
	["production-server", "R2"],

	["release-server", "R2"],

	["production-ipc", "R44"],

	["release-ipc", "R44"],

	["debug-electron-bundled", "R7"],

	["production-worker", "R10"],

	["production-remote", "R12"],

	["production-embedded", "R30"],

	["release-embedded", "R30"],

	["production-minimal", "R31"],

	["release-minimal", "R31"],

	["production-headless", "R33"],

	["production-sidecar", "R3"],

	["release-sidecar", "R3"],

	["debug-grove", "R6"],

	["debug-grove-web", "R18"],

	["debug-server-node", "R1"],

	["production-grove", "R6"],

	["production-grove-web", "R18"],

	["production-server-node", "R1"],

	["debug-sky", "R45"],

	["production-sky", "R45"],

	["debug-vine-grpc", "R47"],

	["debug-vine-grpc-web", "R48"],

	["oxc-bundle", "R14"],

	["production-bundled", "R14"],
] as const;

function ResolveProfile(Profile: string, Extra: Record<string, string> = {}) {
	return ResolveRoute({
		LandProfile: Profile,

		LandVariant: "Mountain",

		...Extra,
	});
}

describe("Wind non-debug-mountain profile variants", () => {
	it("ProfileRoutes covers the nine named profiles and their siblings", () => {
		expect(
			Object.keys(ProfileRoutes).length,

			"canonical profile route count",
		).toBe(47);

		expect(Object.keys(ProfileRoutes).sort(), "ProfileRoutes keys").toEqual(
			Object.keys(Profiles).sort(),
		);

		for (const [Profile, Route] of [...NamedProfiles, ...Siblings]) {
			expect(ProfileRoutes[Profile]?.Body.RouteID, Profile).toBe(Route);

			const Resolved = ResolveProfile(Profile);

			expect(Resolved.Name, Profile).toBe(Route);

			expect(ValidateRoute(Resolved), Profile).toEqual([]);
		}
	});

	it("profile surfaces select their renderer family", () => {
		const Expected: ReadonlyArray<{
			Profile: string;

			Renderer: string;

			Bridge: string;

			MainProcessService: string;

			Headless: boolean;

			Embedded: boolean;

			Remote: boolean;
		}> = [
			{
				Bridge: "ServerWS",
				Embedded: false,
				Headless: false,
				MainProcessService: "None",
				Profile: "debug-server",
				Remote: false,
				Renderer: "ServerWS",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: false,
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-static",
				Remote: false,
				Renderer: "TauriChannel",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: true,
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-ipc",
				Remote: false,
				Renderer: "TauriChannel",
			},
			{
				Bridge: "ElectronIPC",
				Embedded: false,
				Headless: false,
				MainProcessService: "None",
				Profile: "debug-electron",
				Remote: false,
				Renderer: "ElectronIPC",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: false,
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-worker",
				Remote: false,
				Renderer: "TauriChannel",
			},
			{
				Bridge: "ServerWS",
				Embedded: false,
				Headless: false,
				MainProcessService: "None",
				Profile: "debug-remote",
				Remote: true,
				Renderer: "ServerWS",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: true,
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-embedded",
				Remote: false,
				Renderer: "TauriChannel",
			},
			{
				Bridge: "TauriChannelClient",
				Embedded: true,
				Headless: false,
				MainProcessService: "TauriChannelClient",
				Profile: "debug-minimal",
				Remote: false,
				Renderer: "TauriChannel",
			},
			{
				Bridge: "ServerWS",
				Embedded: false,
				Headless: true,
				MainProcessService: "None",
				Profile: "debug-headless",
				Remote: false,
				Renderer: "ServerWS",
			},
		];

		for (const Case of Expected) {
			const Route = ResolveProfile(Case.Profile);

			const Plan = RendererPlan(Route);

			const Selection = SelectTransport(Route);

			expect(Plan.Renderer, Case.Profile).toBe(Case.Renderer);

			expect(Plan.Bridge, Case.Profile).toBe(Case.Bridge);

			expect(Plan.MainProcessService, Case.Profile).toBe(
				Case.MainProcessService,
			);

			expect(Plan.Headless, Case.Profile).toBe(Case.Headless);

			expect(Plan.Embedded, Case.Profile).toBe(Case.Embedded);

			expect(Plan.Remote, Case.Profile).toBe(Case.Remote);

			expect(Selection.Renderer, Case.Profile).toBe(Case.Renderer);

			expect(Selection.MainProcessService, Case.Profile).toBe(
				Case.MainProcessService,
			);

			expect(Selection.LegacyEvents, Case.Profile).toBe(false);
		}

		expect(() =>
			CreateRendererRegistry(ResolveProfile("debug-headless")).ForWindow(
				1,
			),
		).toThrow(/headless route has no renderer/);
	});

	it("profile tiers follow the route when not overridden", () => {
		for (const [Profile, Route] of NamedProfiles) {
			const Resolved = ResolveProfile(Profile);

			const NoExtensionHost = Route === "R4" || Route === "R31";

			expect(TierOf(Resolved, "ExtensionHost"), Profile).toBe(
				NoExtensionHost ? "Disabled" : "Process",
			);
		}

		expect(
			TierOf(
				ResolveProfile("debug-ipc", {
					TierExtensionHost: "Disabled",
				}),

				"ExtensionHost",
			),
		).toBe("Disabled");

		expect(
			TierOf(
				ResolveProfile("debug-ipc", {
					TierShim: "Proxy",
				}),

				"Shim",
			),
		).toBe("Proxy");

		const Shim = ResolveProfile("debug-embedded", {
			LandFlavor: "Shim",
		});

		expect(Shim.ProductFlavor).toBe("IWTNMMMMMMS");

		expect(TierOf(Shim, "Shim")).toBe("Proxy");

		expect(TierOf(Shim, "ExtensionHost")).toBe("Process");
	});

	it("runtime WindRoute reflects the selected profile", async () => {
		process.env["LandProfile"] = "debug-remote";

		process.env["LandVariant"] = "Mountain";

		delete process.env["LandRoute"];

		vi.resetModules();

		const Remote = await import("../Source/Configuration/Route.js");

		expect(Remote.WindRoute.Name).toBe("R12");

		expect(Remote.RendererPlan(Remote.WindRoute).Remote).toBe(true);

		process.env["LandProfile"] = "debug-headless";

		vi.resetModules();

		const Headless = await import("../Source/Configuration/Route.js");

		expect(Headless.WindRoute.Name).toBe("R33");

		expect(Headless.RendererPlan(Headless.WindRoute).Headless).toBe(true);
	});

	it("runtime bridge retires legacy sky:// events for a vanilla profile", async () => {
		process.env["LandProfile"] = "debug-ipc";

		process.env["LandVariant"] = "Mountain";

		delete process.env["LandRoute"];

		const Listeners: string[] = [];

		vi.resetModules();

		vi.doMock("@tauri-apps/api/event", () => ({
			listen: vi.fn(async (Event: string) => {
				Listeners.push(Event);

				return vi.fn();
			}),
		}));

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: vi.fn(async () => undefined) } },
		};

		const { TauriMainProcessService } =
			await import("../Source/Service/TauriMainProcessService.js");

		new TauriMainProcessService(1)
			.getChannel("configuration")
			.listen("onDidChangeConfiguration")(() => {})
			.dispose();

		await new Promise<void>((Resolve) => setTimeout(Resolve, 20));

		expect(Listeners).toEqual([]);
	});
});
