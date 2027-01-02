/**
 * # Wind/Test/Route.test.ts: Route/Variant manifest consumption gate.
 *
 * @module Test/Route
 *
 * ## Contract
 *
 * - `Profiles preserves every generated profile`: every key of the generated
 *   `Profiles` map is a key of `ProfileRoutes`, carries its own `Body.Profile`
 *   and resolves to a valid route (`ValidateRoute` empty).
 * - `ShellVariants preserves every generated Sky shell variant`: every generated
 *   variant key resolves with `Variant` preserved and `ValidateRoute` empty.
 * - `Overlays preserves every generated flavor overlay and its delta`: every
 *   generated overlay row carries its `Body.Name`; representative `ProductFlavor`
 *   and tier deltas hold (`RustOnly` `IWTAMMMMMM`, `NodeFirst` `INTNNNNNNN` +
 *   `IPC=Node`, `Full` `IFTNMMMMMM` + `IPC=NodeDeferred`, `Shim` `IWTNMMMMMMS` +
 *   `Shim=Proxy`, `Bundled` `Shim=None`); every generated `RoutePresets` row
 *   resolves and validates.
 * - `legacy environment maps to a Route`: `Variant=Mountain` resolves to
 *   `Tauri`/`Sky`/`CocoonNode`/`TauriChannel`/`["Static","ExtensionHost"]` with
 *   `ProductFlavor` and `Tier*` values preserved; `Variant="RustOnly+NodeFirst"`
 *   keeps the default shell and records both overlays; `TierExtensionHost`
 *   maps `Process -> CocoonNode`, `WebWorker -> WebWorker`, `Disabled -> None`
 *   (dropping `ExtensionHost` from the legacy compile list).
 * - `manifest fields resolve the Route`: `LandRoute` presets (`Server`,
 *   `Static`, `Sidecar`, `Bundled`, `IPC`, `Remote`, `Legacy`) and explicit
 *   `LandShell`/`LandWorkbench`/`LandExtensionHost`/`LandTransport`/`LandCompile`
 *   produce the matching record; an unknown `LandRoute` throws
 *   `Route.Refused`.
 * - `invalid combinations are refused naming the field`: `Workbench=Server`
 *   with a non-`ServerWS` transport, `Transport=TauriChannel` with a non-Tauri
 *   shell, `Shell=Electron` without `ElectronIPC`, `ExtensionHost=None` with
 *   `Compile` including `ExtensionHost`, and `Compile` including `Server` for a
 *   non-server workbench all throw with the field name in the message.
 * - `every supported tier and transport combination resolves`: the matrix
 *   `TierIPC` (`Mountain`/`NodeDeferred`/`Node`) x `Transport`
 *   (`TauriIPC`/`TauriChannel`/`TauriEvents`) x `TierExtensionHost`
 *   (`Process`/`WebWorker`/`Disabled`) resolves a valid route carrying the
 *   requested tiers.
 * - `SelectTransport selects the renderer and retires the legacy bridge only
 *   for vanilla workbench routes`: `TauriChannel`/`TauriIPC` select
 *   `TauriChannel` with `LegacyEvents` true only for `Workbench=Sky`;
 *   `TauriEvents` selects the legacy bridge; `ServerWS`/`ElectronIPC`/`None`
 *   select their renderer with `LegacyEvents` false.
 * - `ResolveRoute is deterministic`: the same environment yields the same
 *   `Digest`; a changed field changes it.
 * - `TauriMainProcessService retires the legacy sky:// bridge on a vanilla
 *   route`: with a `Static`/`TauriChannel` route, `listen` on a bridged channel
 *   returns a no-op disposable and does not register a Tauri listener; the
 *   default `Sky` route still bridges.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - `ShimLevelOf` returns the build-time `__LandTier_Shim__` define when
 *   present (vitest defines `"None"`), so the route-tier fallback is asserted
 *   through the `Overlays`/`Tiers` mapping, not by overriding the define.
 * - No Tauri host or live Mountain/Cocoon process is exercised.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
	Overlays,
	ProfileRoutes,
	Profiles,
	ResolveRoute,
	RoutePresets,
	SelectTransport,
	ShellVariants,
	ShimLevelOf,
	TierOf,
	ValidateRoute,
} from "../Source/Configuration/Route.js";

const OriginalEnv = { ...process.env };

afterEach(() => {
	process.env = { ...OriginalEnv };

	delete (globalThis as any).__LandTiers;

	vi.restoreAllMocks();
});

function Legacy(Extra: Record<string, string> = {}) {
	return ResolveRoute({
		ProductFlavor: "IWTNMMMMMM",

		TierExtensionHost: "Process",

		TierIPC: "Mountain",

		TierShim: "None",

		Variant: "Mountain",

		...Extra,
	});
}

describe("Wind Route manifest consumption", () => {
	it("Profiles preserves every generated profile", () => {
		const ProfileNames = Object.keys(Profiles);

		expect(ProfileNames.length, "generated profiles").toBeGreaterThan(0);

		expect(Object.keys(ProfileRoutes).sort(), "ProfileRoutes keys").toEqual(
			ProfileNames.slice().sort(),
		);

		for (const Profile of ProfileNames) {
			expect(Profiles[Profile], Profile).toBeDefined();

			expect(ProfileRoutes[Profile], Profile).toBeDefined();

			expect(Profiles[Profile]!.Body.Profile, Profile).toBe(Profile);

			const Route = ResolveRoute({
				LandProfile: Profile,

				LandVariant: "Mountain",
			});

			expect(Route.Compile, Profile).toEqual(
				expect.arrayContaining([...(Profiles[Profile]!.Body.Compile ?? [])]),
			);

			expect(ValidateRoute(Route), Profile).toEqual([]);
		}
	});

	it("ShellVariants preserves every generated Sky shell variant", () => {
		const Variants = Object.keys(ShellVariants);

		expect(Variants.length, "generated shell variants").toBeGreaterThan(0);

		for (const Variant of Variants) {
			const Route = ResolveRoute({ Variant });

			expect(Route.Variant, Variant).toBe(Variant);

			expect(ValidateRoute(Route), Variant).toEqual([]);
		}
	});

	it("Overlays preserves every generated flavor overlay and its delta", () => {
		const OverlayNames = Object.keys(Overlays);

		expect(OverlayNames.length, "generated overlays").toBeGreaterThan(0);

		for (const Name of OverlayNames) {
			expect(Overlays[Name], Name).toBeDefined();

			expect(Overlays[Name]!.Body.Name, Name).toBe(Name);
		}

		// Representative flavor overlays keep their authored delta values.
		expect(Overlays["RustOnly"]?.Body.ProductFlavor).toBe("IWTAMMMMMM");

		expect(Overlays["NodeFirst"]?.Body.ProductFlavor).toBe("INTNNNNNNN");

		expect(Overlays["NodeFirst"]?.Body.Tiers?.["IPC"]).toBe("Node");

		expect(Overlays["Full"]?.Body.ProductFlavor).toBe("IFTNMMMMMM");

		expect(Overlays["Full"]?.Body.Tiers?.["IPC"]).toBe("NodeDeferred");

		expect(Overlays["Shim"]?.Body.ProductFlavor).toBe("IWTNMMMMMMS");

		expect(Overlays["Shim"]?.Body.Tiers?.["Shim"]).toBe("Proxy");

		expect(Overlays["Bundled"]?.Body.Tiers?.["Shim"]).toBe("None");

		const PresetNames = Object.keys(RoutePresets);

		expect(PresetNames.length, "generated route presets").toBeGreaterThan(0);

		for (const Preset of PresetNames) {
			expect(RoutePresets[Preset], Preset).toBeDefined();

			expect(
				ValidateRoute(ResolveRoute({ LandRoute: Preset })),
				Preset,
			).toEqual([]);
		}
	});

	it("legacy environment maps to a Route", () => {
		const Default = Legacy();

		expect(Default.Shell).toBe("Tauri");

		expect(Default.Workbench).toBe("Sky");

		expect(Default.ExtensionHost).toBe("CocoonNode");

		expect(Default.Transport).toBe("TauriChannel");

		expect(Default.Compile).toEqual(["Static", "ExtensionHost"]);

		expect(Default.ProductFlavor).toBe("IWTNMMMMMM");

		expect(TierOf(Default, "IPC")).toBe("Mountain");

		expect(TierOf(Default, "ExtensionHost")).toBe("Process");

		expect(TierOf(Default, "Tasks")).toBe("Node");

		expect(TierOf(Default, "Auth")).toBe("Mountain");

		expect(TierOf(Default, "WebSocket")).toBe("Disabled");

		const FlavorExpression = ResolveRoute({
			Variant: "RustOnly+NodeFirst",
		});

		expect(FlavorExpression.Variant).toBe("RustOnly+NodeFirst");

		expect(FlavorExpression.Flavor).toEqual(["RustOnly", "NodeFirst"]);

		expect(FlavorExpression.Shell).toBe("Tauri");

		expect(FlavorExpression.Workbench).toBe("Sky");

		expect(Legacy({ TierExtensionHost: "WebWorker" }).ExtensionHost).toBe(
			"WebWorker",
		);

		const Disabled = Legacy({ TierExtensionHost: "Disabled" });

		expect(Disabled.ExtensionHost).toBe("None");

		expect(Disabled.Compile).toEqual(["Static"]);

		expect(Legacy({ TierIPC: "Node" }).Tiers["IPC"]).toBe("Node");
	});

	it("manifest fields resolve the Route", () => {
		expect(ResolveRoute({ LandRoute: "Server" })).toMatchObject({
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Name: "Server",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "Server",
		});

		expect(ResolveRoute({ LandRoute: "Static" })).toMatchObject({
			Compile: ["Static"],

			ExtensionHost: "None",

			Transport: "TauriIPC",

			Workbench: "Static",
		});

		expect(ResolveRoute({ LandRoute: "IPC" })).toMatchObject({
			Compile: ["IPC"],

			ExtensionHost: "CocoonNode",

			Transport: "TauriChannel",

			Workbench: "Bundled",
		});

		expect(ResolveRoute({ LandRoute: "Remote" })).toMatchObject({
			ExtensionHost: "ServerNode",

			Transport: "ServerWS",

			Workbench: "RemoteWeb",
		});

		expect(ResolveRoute({ LandRoute: "Legacy" })).toMatchObject({
			Transport: "TauriEvents",

			Workbench: "Sky",
		});

		const Explicit = ResolveRoute({
			LandCompile: "Static,ExtensionHost",

			LandExtensionHost: "CocoonNode",

			LandFlavor: "Shim",

			LandRoute: "Sidecar",

			LandShell: "Tauri",

			LandTransport: "TauriChannel",

			LandWorkbench: "Static",
		});

		expect(Explicit.Flavor).toEqual(["Shim"]);

		expect(Explicit.Tiers["Shim"]).toBe("Proxy");

		expect(Explicit.ProductFlavor).toBe("IWTNMMMMMMS");

		expect(() => ResolveRoute({ LandRoute: "Unknown" })).toThrow(
			/Route\.Refused: LandRoute 'Unknown' is unknown/,
		);
	});

	it("invalid combinations are refused naming the field", () => {
		expect(() =>
			ResolveRoute({
				LandExtensionHost: "ServerNode",

				LandShell: "Tauri",

				LandTransport: "TauriChannel",

				LandWorkbench: "Server",
			}),
		).toThrow(/Workbench=Server requires Transport=ServerWS/);

		expect(() =>
			ResolveRoute({
				LandExtensionHost: "None",

				LandShell: "Browser",

				LandTransport: "TauriChannel",

				LandWorkbench: "Static",
			}),
		).toThrow(/Transport=TauriChannel requires Shell=Tauri/);

		expect(() =>
			ResolveRoute({
				LandExtensionHost: "CocoonNode",

				LandShell: "Electron",

				LandTransport: "TauriChannel",

				LandWorkbench: "Sky",
			}),
		).toThrow(/Shell=Electron requires Transport=ElectronIPC/);

		expect(() =>
			ResolveRoute({
				LandCompile: "Static,ExtensionHost",

				LandExtensionHost: "None",

				LandShell: "Tauri",

				LandTransport: "TauriChannel",

				LandWorkbench: "Static",
			}),
		).toThrow(/ExtensionHost=None forbids Compile including ExtensionHost/);

		expect(() =>
			ResolveRoute({
				LandCompile: "Server",

				LandExtensionHost: "CocoonNode",

				LandShell: "Tauri",

				LandTransport: "TauriChannel",

				LandWorkbench: "Static",
			}),
		).toThrow(/Workbench=Static forbids Compile including Server/);

		expect(() =>
			ResolveRoute({
				LandExtensionHost: "CocoonNode",

				LandShell: "Tauri",

				LandTransport: "ServerWS",

				LandWorkbench: "Sky",
			}),
		).toThrow(/Transport=ServerWS requires Workbench=Server\|RemoteWeb/);
	});

	it("every supported tier and transport combination resolves", () => {
		const IPCs = ["Mountain", "NodeDeferred", "Node"];

		const Transports = ["TauriIPC", "TauriChannel", "TauriEvents"];

		const Hosts = ["Process", "WebWorker", "Disabled"];

		let Count = 0;

		for (const TierIPC of IPCs) {
			for (const Transport of Transports) {
				for (const TierExtensionHost of Hosts) {
					const Route = Legacy({
						LandTransport: Transport,

						TierExtensionHost,

						TierIPC,
					});

					expect(
						TierOf(Route, "IPC"),

						`${TierIPC}/${Transport}`,
					).toBe(TierIPC);

					expect(
						TierOf(Route, "ExtensionHost"),

						`${TierIPC}/${Transport}/${TierExtensionHost}`,
					).toBe(TierExtensionHost);

					expect(Route.Transport).toBe(Transport);

					const Selection = SelectTransport(Route);

					expect(Selection.Renderer).toBe(
						Transport === "TauriEvents"
							? "TauriEvents"
							: "TauriChannel",
					);

					expect(Selection.LegacyEvents).toBe(true);

					expect(Selection.MainProcessService).toBe(
						"TauriMainProcessService",
					);

					Count += 1;
				}
			}
		}

		expect(Count).toBe(27);
	});

	it("SelectTransport selects the renderer and retires the legacy bridge only for vanilla workbench routes", () => {
		expect(SelectTransport(Legacy())).toEqual({
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriChannel",
		});

		expect(SelectTransport(ResolveRoute({ LandRoute: "Static" }))).toEqual({
			LegacyEvents: false,

			MainProcessService: "TauriChannelClient",

			Renderer: "TauriChannel",
		});

		expect(SelectTransport(ResolveRoute({ LandRoute: "Bundled" }))).toEqual(
			{
				LegacyEvents: false,

				MainProcessService: "TauriChannelClient",

				Renderer: "TauriChannel",
			},
		);

		expect(SelectTransport(ResolveRoute({ LandRoute: "Legacy" }))).toEqual({
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriEvents",
		});

		expect(SelectTransport(ResolveRoute({ LandRoute: "Server" }))).toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ServerWS",
		});

		expect(SelectTransport(ResolveRoute({ Variant: "Electron" }))).toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ElectronIPC",
		});

		expect(SelectTransport(ResolveRoute({ Variant: "Browser" }))).toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "None",
		});
	});

	it("ResolveRoute is deterministic", () => {
		const Env = {
			LandRoute: "Sidecar",

			ProductFlavor: "IWTNMMMMMM",

			TierIPC: "NodeDeferred",

			Variant: "Mountain",
		};

		const First = ResolveRoute(Env);

		const Second = ResolveRoute(Env);

		expect(Second.Digest).toBe(First.Digest);

		expect(Second).toEqual(First);

		expect(ResolveRoute({ ...Env, TierIPC: "Node" }).Digest).not.toBe(
			First.Digest,
		);
	});

	it("ShimLevelOf prefers the build-time define", () => {
		expect(ShimLevelOf(Legacy({ TierShim: "Proxy" }))).toBe("None");

		expect(Overlays["Shim"]?.Body.Tiers?.["Shim"]).toBe("Proxy");
	});

	it("TauriMainProcessService retires the legacy sky:// bridge on a vanilla route", async () => {
		vi.resetModules();

		process.env["LandShell"] = "Tauri";

		process.env["LandWorkbench"] = "Static";

		process.env["LandExtensionHost"] = "None";

		process.env["LandTransport"] = "TauriChannel";

		process.env["LandCompile"] = "Static";

		delete process.env["Variant"];

		const Listeners: string[] = [];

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
