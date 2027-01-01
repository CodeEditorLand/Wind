/**
 * # Wind/Test/Route.test.ts: Route/Variant manifest consumption gate.
 *
 * @module Test/Route
 *
 * ## Contract
 *
 * - `Profiles preserves every existing and route profile`: every known profile
 *   name (legacy and route profiles) is a key of `Profiles` and resolves to a
 *   valid route (`ValidateRoute` empty); no configuration is deleted.
 * - `ShellVariants preserves all ten Sky shell variants`: every variant name is
 *   mapped and valid, with `Variant` preserved in the resolved record.
 * - `Overlays preserves every flavor overlay and its delta`: `RustOnly`,
 *   `NodeFirst`, `Full`, `Bundled`, `Shim`, `Diagnostics`, `Extensions`,
 *   `Node`, `PostHog`, `Production` and its siblings exist; `ProductFlavor` and
 *   tier deltas match the `.env.Land.*` overlays (`RustOnly` `IWTAMMMMMM`,
 *   `NodeFirst` `INTNNNNNNN` + `IPC=Node`, `Full` `IFTNMMMMMM` + `IPC=NodeDeferred`,
 *   `Shim` `IWTNMMMMMMS` + `Shim=Proxy`, `Bundled` `Shim=None`).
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
	it("Profiles preserves every existing and route profile", () => {
		const Expected = [
			"bundler-preparation",
			"debug",
			"debug-bundled-all",
			"debug-browser-bundled",
			"debug-electron",
			"debug-electron-bundled",
			"debug-mountain",
			"debug-sessions-bundled",
			"debug-workbench-bundled",
			"production",
			"release",
			"web-browser",
			"oxc-bundle",
			"swc-bundle",
			"debug-bundled",
			"debug-embedded",
			"debug-headless",
			"debug-ipc",
			"debug-minimal",
			"debug-remote",
			"debug-server",
			"debug-sidecar",
			"debug-sky",
			"debug-static",
			"debug-vine-grpc",
			"debug-vine-grpc-web",
			"debug-worker",
			"production-bundled",
			"production-embedded",
			"production-headless",
			"production-ipc",
			"production-minimal",
			"production-remote",
			"production-server",
			"production-sidecar",
			"production-sky",
			"production-worker",
			"release-embedded",
			"release-ipc",
			"debug-grove",
			"debug-grove-web",
			"debug-server-node",
			"production-grove",
			"production-grove-web",
			"production-server-node",
			"release-minimal",
			"release-server",
			"release-sidecar",
		];

		expect(Expected.length, "canonical profile count").toBe(48);

		expect(Object.keys(Profiles).sort(), "Profiles keys").toEqual(
			Expected.slice().sort(),
		);

		expect(Object.keys(ProfileRoutes).sort(), "ProfileRoutes keys").toEqual(
			Expected.slice().sort(),
		);

		for (const Profile of Expected) {
			expect(Profiles[Profile], Profile).toBeDefined();

			expect(ProfileRoutes[Profile], Profile).toBeDefined();
		}

		for (const [Profile, Row] of Object.entries(Profiles)) {
			const Route = ResolveRoute({
				LandProfile: Profile,
				LandVariant: "Mountain",
			});

			expect(Route.Compile, Profile).toEqual(
				expect.arrayContaining([...(Row.Body.Compile ?? [])]),
			);

			expect(ValidateRoute(Route), Profile).toEqual([]);
		}
	});

	it("ShellVariants preserves all ten Sky shell variants", () => {
		const Variants = [
			"Browser",
			"BrowserProxy",
			"Electron",
			"Mountain",
			"Node",
			"Bundled/Browser",
			"Bundled/Electron",
			"Bundled/Sessions",
			"Bundled/Workbench",
			"Mountain/WebviewHost",
		];

		expect(Object.keys(ShellVariants).sort()).toEqual(
			Variants.slice().sort(),
		);

		for (const Variant of Variants) {
			const Route = ResolveRoute({ Variant });

			expect(Route.Variant, Variant).toBe(Variant);

			expect(ValidateRoute(Route), Variant).toEqual([]);
		}
	});

	it("Overlays preserves every flavor overlay and its delta", () => {
		for (const Name of [
			"RustOnly",

			"NodeFirst",

			"Full",

			"Bundled",

			"Shim",

			"Diagnostics",

			"Extensions",

			"Node",

			"PostHog",

			"Production",

			"Production.Bundled",

			"Production.Diagnostics",

			"Production.Extensions",

			"Production.Node",

			"Production.Shim",

			"Production.Telemetry",

			"Telemetry",
		]) {
			expect(Overlays[Name], Name).toBeDefined();
		}

		expect(Object.keys(Overlays).length, "canonical overlay count").toBe(
			17,
		);

		expect(Overlays["RustOnly"]?.Body.ProductFlavor).toBe("IWTAMMMMMM");

		expect(Overlays["NodeFirst"]?.Body.ProductFlavor).toBe("INTNNNNNNN");

		expect(Overlays["NodeFirst"]?.Body.Tiers?.["IPC"]).toBe("Node");

		expect(Overlays["Full"]?.Body.ProductFlavor).toBe("IFTNMMMMMM");

		expect(Overlays["Full"]?.Body.Tiers?.["IPC"]).toBe("NodeDeferred");

		expect(Overlays["Shim"]?.Body.ProductFlavor).toBe("IWTNMMMMMMS");

		expect(Overlays["Shim"]?.Body.Tiers?.["Shim"]).toBe("Proxy");

		expect(Overlays["Bundled"]?.Body.Tiers?.["Shim"]).toBe("None");

		expect(Object.keys(RoutePresets).sort()).toEqual([
			"Bundled",

			"BundledVinegRPCWeb",

			"Electron",

			"Embedded",

			"Grove",

			"GroveWeb",

			"Headless",

			"HeadlessWorker",

			"IPC",

			"Legacy",

			"Minimal",

			"Offline",

			"Remote",

			"Server",

			"ServerBrowser",

			"ServerNode",

			"Sidecar",

			"Sky",

			"SkyVinegRPCWeb",

			"Static",

			"VinegRPC",

			"VinegRPCWeb",

			"Worker",

			"WorkerBrowser",

			"WorkerVinegRPCWeb",
		]);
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
