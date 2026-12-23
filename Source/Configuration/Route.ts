/**
 * # Wind/Source/Configuration/Route.ts: Wind's single reader of the Route/Variant manifest.
 *
 * @module Configuration/Route
 *
 * ## Contract
 *
 * - `Route` is the one record Wind consumes: `Name`, `Variant`, `Shell`,
 *   `Workbench`, `ExtensionHost`, `Transport`, `Compile`, `ProductFlavor`,
 *   `Flavor`, `Tiers` and `Digest`. Shell is `Tauri|Browser|Node|Electron`,
 *   Workbench is `Server|Static|Bundled|Sky|RemoteWeb`, ExtensionHost is
 *   `ServerNode|CocoonNode|GroveWASM|WebWorker|None`, Transport is
 *   `ServerWS|TauriIPC|TauriChannel|TauriEvents|VineGRPC|VineGRPCWeb|WebSocketDirect|ElectronIPC|None`,
 *   Compile is a list of `Server|Static|ExtensionHost|IPC`.
 * - `ResolveRoute(Env?)` reads the flat manifest fields `LandRoute`, `LandShell`,
 *   `LandWorkbench`, `LandExtensionHost`, `LandTransport`, `LandCompile`,
 *   `LandVariant`, `LandProfile`, `LandFlavor` when present; otherwise it maps
 *   the legacy build environment (`Variant`, `TierExtensionHost`,
 *   `ProductFlavor`, `Tier*`) through `ShellVariants`, `Profiles` and `Overlays`.
 *   Every existing profile, overlay and Sky shell variant is preserved as a
 *   mapping; none is deleted.
 * - `Tiers` comes from the generated `Utility/Tier.ts` defaults merged with any
 *   `Tier*` keys in `Env`; `TierOf(Route, Name)` returns one tier value. No
 *   Wind module reads `Tier*` from the environment directly. The
 *   `ExtensionHost` tier follows the resolved route when not set explicitly:
 *   `Disabled` for `ExtensionHost=None`, `Process` otherwise.
 * - `ProfileRoutes` maps every non-debug-mountain build profile to its route id
 *   (`R2`/`R4`/`R5`/`R7`/`R10`/`R12`/`R30`/`R31`/`R33`); `ResolveRoute` uses
 *   it for `Name` when a profile is selected without `LandRoute`.
 * - `ValidateRoute(Route)` returns errors naming the offending field:
 *   `Workbench=Server` needs `ExtensionHost=ServerNode`, `Transport=ServerWS`
 *   and `Compile` including `Server`; `Transport=ServerWS` needs
 *   `Workbench=Server|RemoteWeb`; `Transport=TauriIPC|TauriChannel|TauriEvents`
 *   needs `Shell=Tauri`; `Shell=Electron` needs `Transport=ElectronIPC`;
 *   `Shell!=Tauri` forbids `TauriIPC|TauriChannel|TauriEvents`; `Transport=VineGRPC`
 *   needs `Shell=Tauri` and `Workbench=Static|Bundled|Sky|Embedded`;
 *   `Transport=VineGRPCWeb` needs `Shell=Tauri|Browser` and
 *   `Workbench=Static|Bundled|Sky|Embedded`; `ExtensionHost=None` forbids
 *   `Compile` including `ExtensionHost`. `ResolveRoute` throws
 *   `Route.Refused: ...` on any violation.
 * - `SelectTransport(Route)` returns `{ Renderer, LegacyEvents }`: `TauriEvents`
 *   selects the legacy `sky://` bridge (`LegacyEvents: true`); `TauriIPC` and
 *   `TauriChannel` select the channel renderer (`TauriChannel`) with
 *   `LegacyEvents` true only for the legacy `Sky` workbench and false for the
 *   vanilla workbench routes (`Static`/`Bundled`), retiring the legacy bridge
 *   there; `VineGRPC` selects `VineGRPC` and `VineGRPCWeb` selects
 *   `VineGRPCWeb`, both with `MainProcessService: "GrpcChannelClient"` and
 *   `Bridge: "GrpcChannelClient"` (the RendererService gRPC client);
 *   `ServerWS` selects `ServerWS`; `ElectronIPC` selects `ElectronIPC`;
 *   `None` selects `None`.
 * - `ShimLevelOf(Route)` resolves `TierShim` once: the build-time
 *   `__LandTier_Shim__` define when present, else `TierShim` from the resolved
 *   tiers/environment, else `"None"`.
 * - `MUST` keep `ResolveRoute` deterministic: the same `Env` yields the same
 *   record and `Digest`.
 *
 * ## Limits
 *
 * - Does not validate invariants at build time (Maintain owns the build gate);
 *   `ResolveRoute`/`ValidateRoute` are Wind's runtime consumption guard.
 * - Does not resolve `.env.Land*` files: the build resolver hands Wind the
 *   already-resolved environment; `Overlays` records each overlay's tier and
 *   `ProductFlavor` delta for mapping and tests.
 * - `Transport=None` means Wind's renderer bridge is not in the path (browser
 *   polyfill, pure Node server, static page).
 */

import type { ShimLevel } from "../Shim/Type.js";

import Tier from "../Utility/Tier.js";

import { RouteCatalog } from "./RouteCatalog.js";

/** Shell dimension: who owns the window. */
export type ShellValue = "Tauri" | "Browser" | "Node" | "Electron";

/** Workbench dimension: how the UI is obtained. */
export type WorkbenchValue =
	| "Server"
	| "Static"
	| "Bundled"
	| "Sky"
	| "RemoteWeb"
	| "Desktop"
	| "Embedded"
	| "None";

/** Extension-host dimension: where the extension host runs. */
export type ExtensionHostValue =
	| "ServerNode"
	| "CocoonNode"
	| "CocoonInProcess"
	| "GroveWASM"
	| "WebWorker"
	| "ExtensionHostWorker"
	| "None";

/** Renderer transport dimension. */
export type TransportValue =
	| "ServerWS"
	| "TauriIPC"
	| "TauriChannel"
	| "TauriEvents"
	| "VineGRPC"
	| "VineGRPCWeb"
	| "WebSocketDirect"
	| "ElectronIPC"
	| "None";

/** Single/multi window mode (R35). */
export type WindowMode = "Single" | "Multi";

/** Single/multi workspace mode (R36). */
export type WorkspaceMode = "Single" | "Multi";

/** Single/multi extension-host mode (R16/R37). */
export type HostMode = "Single" | "Multi";

/** Extra route axes beyond the five core dimensions. */
export interface RouteAxes {
	/** Window count mode: `Multi` = R35 multi-window. */
	readonly Windows: WindowMode;

	/** Workspace count mode: `Multi` = R36 multi-workspace. */
	readonly Workspace: WorkspaceMode;

	/** Extension-host count mode: `Multi` = R16/R37 multi-host. */
	readonly Hosts: HostMode;

	/** Offline/PWA route: `true` = R40 offline cache. */
	readonly Offline: boolean;
}

/** Compile dimension: which Rest flavour/compile output the route needs. */
export type CompileValue =
	| "Server"
	| "Static"
	| "ExtensionHost"
	| "ExtensionHostWorker"
	| "IPC"
	| "Desktop";

/** The single resolved route record Wind consumes. */
export interface Route {
	/** Route name (`Server`, `Sidecar`, `Static`, `IPC`, `Bundled`, `Remote`, `Legacy`, ...). */
	readonly Name: string;

	/** Sky shell variant name preserved from the manifest (`Mountain`, `Bundled/Workbench`, ...). */
	readonly Variant: string;

	readonly Shell: ShellValue;

	readonly Workbench: WorkbenchValue;

	readonly ExtensionHost: ExtensionHostValue;

	readonly Transport: TransportValue;

	readonly Compile: readonly CompileValue[];

	/** Extra route axes (window/workspace/host mode, offline). */
	readonly Axes: RouteAxes;

	/** Ten-char `ProductFlavor` code (e.g. `IWTNMMMMMM`). */
	readonly ProductFlavor: string;

	/** Overlay names applied to the route (e.g. `RustOnly`, `Shim`). */
	readonly Flavor: readonly string[];

	/** Resolved `Tier*` values keyed without the `Tier` prefix (`IPC`, `Terminal`, ...). */
	readonly Tiers: Readonly<Record<string, string>>;

	/** Stable digest of the canonical record. */
	readonly Digest: string;
}

/** A partial route used by the profile/variant/overlay mapping tables. */
type RouteShape = Pick<
	Route,
	"Shell" | "Workbench" | "ExtensionHost" | "Transport" | "Compile"
>;

/** A mapping row: route shape plus optional overlay/tier/flavor deltas. */
interface MappingRow extends Partial<RouteShape> {
	readonly Name?: string;

	readonly ProductFlavor?: string;

	readonly Flavor?: readonly string[];

	readonly Tiers?: Readonly<Record<string, string>>;

	readonly Axes?: Partial<RouteAxes>;
}

/** Existing and proposed route profiles, preserved as mappings. */
export const Profiles: Readonly<Record<string, MappingRow>> = {
	"bundler-preparation": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Static",
	},

	debug: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Sky",
	},

	"debug-browser-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"debug-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-bundled-all": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-electron": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Sky",
	},

	"debug-electron-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Bundled",
	},

	"debug-embedded": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-headless": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Node",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"debug-ipc": {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-minimal": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Embedded",
	},

	"debug-mountain": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"debug-remote": {
		Compile: ["Static"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "RemoteWeb",
	},

	"debug-server": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"debug-sessions-bundled": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"debug-sidecar": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"debug-sky": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Sky",
	},

	"debug-static": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"debug-vine-grpc": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPC",

		Workbench: "Static",
	},

	"debug-vine-grpc-web": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Static",
	},

	"debug-workbench-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-worker": {
		Compile: ["Static"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"oxc-bundle": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	production: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"production-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	"production-embedded": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"production-headless": {
		Compile: ["ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Node",

		Transport: "WebSocketDirect",

		Workbench: "None",
	},

	"production-ipc": {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"production-minimal": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"production-remote": {
		Compile: ["Static"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "RemoteWeb",
	},

	"production-server": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"production-sidecar": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"production-sky": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Sky",
	},

	"production-worker": {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	release: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"release-embedded": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"release-ipc": {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"release-minimal": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"release-server": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"release-sidecar": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"swc-bundle": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	"web-browser": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Browser",

		Transport: "ServerWS",

		Workbench: "Server",
	},
};

/**
 * Route id each non-debug-mountain build profile resolves to (Maintain
 * `Build::Route` / `Build-Matrix-Routes` mapping). `ResolveRoute` uses it for
 * the route `Name` when the profile is selected without an explicit
 * `LandRoute`, so Wind reports the same route id as Maintain/Water for every
 * variant profile.
 */
export const ProfileRoutes: Readonly<Record<string, string>> = {
	"debug-electron": "R7",

	"debug-electron-bundled": "R7",

	"debug-embedded": "R30",

	"debug-headless": "R33",

	"debug-ipc": "R5",

	"debug-minimal": "R31",

	"debug-remote": "R12",

	"debug-server": "R2",

	"debug-static": "R4",

	"debug-vine-grpc": "R3",

	"debug-vine-grpc-web": "R3",

	"debug-worker": "R10",

	"production-embedded": "R30",

	"production-headless": "R33",

	"production-ipc": "R5",

	"production-minimal": "R31",

	"production-remote": "R12",

	"production-server": "R2",

	"production-sidecar": "R3",

	"production-worker": "R10",

	"release-embedded": "R30",

	"release-ipc": "R5",

	"release-minimal": "R31",

	"release-server": "R2",

	"release-sidecar": "R3",
};

/** The ten Sky shell variants, preserved as route mappings. */
export const ShellVariants: Readonly<Record<string, MappingRow>> = {
	Browser: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Sky",
	},

	BrowserProxy: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Sky",
	},

	"Bundled/Browser": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"Bundled/Electron": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Bundled",
	},

	"Bundled/Sessions": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"Bundled/Workbench": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	Electron: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Sky",
	},

	Mountain: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"Mountain/WebviewHost": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	Node: {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Node",

		Transport: "None",

		Workbench: "Sky",
	},
};

/** Named `LandRoute` presets (`Server`, `Sidecar`, `Static`, `IPC`, `Bundled`, `Remote`, `Legacy`). */
export const RoutePresets: Readonly<Record<string, MappingRow>> = {
	Bundled: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	BundledVineGRPCWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Bundled",
	},

	Electron: {
		Compile: ["Desktop"],

		ExtensionHost: "ServerNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Desktop",
	},

	Embedded: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Embedded",
	},

	Grove: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "GroveWASM",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	GroveWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "GroveWASM",

		Shell: "Browser",

		Transport: "WebSocketDirect",

		Workbench: "Bundled",
	},

	Headless: {
		Compile: ["ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Node",

		Transport: "WebSocketDirect",

		Workbench: "None",
	},

	HeadlessWorker: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Node",

		Transport: "WebSocketDirect",

		Workbench: "None",
	},

	IPC: {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	Legacy: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriEvents",

		Workbench: "Sky",
	},

	Minimal: {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Embedded",
	},

	Offline: {
		Axes: { Offline: true },

		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	Remote: {
		Compile: ["Static"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "RemoteWeb",
	},

	Server: {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	ServerBrowser: {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Browser",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	ServerNode: {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Node",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	Sidecar: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	Sky: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Sky",
	},

	SkyVineGRPCWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Sky",
	},

	Static: {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	VineGRPC: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPC",

		Workbench: "Static",
	},

	VineGRPCWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Static",
	},

	Worker: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	WorkerBrowser: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Browser",

		Transport: "WebSocketDirect",

		Workbench: "Bundled",
	},

	WorkerVineGRPCWeb: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Static",
	},
};

/** Every existing flavor overlay, preserved with its tier/`ProductFlavor` delta. */
export const Overlays: Readonly<Record<string, MappingRow>> = {
	Bundled: { Flavor: ["Bundled"], Tiers: { Shim: "None" } },

	Diagnostics: { Flavor: ["Diagnostics"] },

	Extensions: { Flavor: ["Extensions"] },

	Full: {
		Flavor: ["Full"],

		ProductFlavor: "IFTNMMMMMM",

		Tiers: { IPC: "NodeDeferred" },
	},

	Node: { Flavor: ["Node"] },

	NodeFirst: {
		Flavor: ["NodeFirst"],

		ProductFlavor: "INTNNNNNNN",

		Tiers: { IPC: "Node" },
	},

	PostHog: { Flavor: ["PostHog"] },

	Production: { Flavor: ["Production"], Tiers: { IPC: "Mountain" } },

	"Production.Bundled": { Flavor: ["Production.Bundled"] },

	"Production.Diagnostics": { Flavor: ["Production.Diagnostics"] },

	"Production.Extensions": { Flavor: ["Production.Extensions"] },

	"Production.Node": { Flavor: ["Production.Node"] },

	"Production.Shim": {
		Flavor: ["Production.Shim"],

		Tiers: { Shim: "Proxy" },
	},

	"Production.Telemetry": { Flavor: ["Production.Telemetry"] },

	RustOnly: {
		Flavor: ["RustOnly"],

		ProductFlavor: "IWTAMMMMMM",

		Tiers: { IPC: "Mountain" },
	},

	Shim: {
		Flavor: ["Shim"],

		ProductFlavor: "IWTNMMMMMMS",

		Tiers: { Shim: "Proxy" },
	},

	Telemetry: { Flavor: ["Telemetry"] },
};

/** Default `ProductFlavor` when the environment does not set one. */
const DefaultProductFlavor = "IWTNMMMMMM";

/** Default Sky shell variant when the environment does not set `Variant`. */
const DefaultVariant = "Mountain";

declare const __LandTier_Shim__: string;

/** The environment `ResolveRoute` reads when no explicit `Env` is passed. */
function CurrentEnv(): Record<string, string | undefined> {
	const ImportMetaEnv =
		(import.meta as unknown as { env?: Record<string, string | undefined> })
			.env ?? {};

	return {
		...((): Record<string, string | undefined> => {
			try {
				return (
					(
						globalThis as {
							process?: { env?: Record<string, string> };
						}
					).process?.env ?? {}
				);
			} catch {
				return {};
			}
		})(),
		...ImportMetaEnv,
	};
}

/** Map `TierExtensionHost` to the route's ExtensionHost value. */
function ExtensionHostOf(
	TierExtensionHost: string | undefined,
): ExtensionHostValue {
	if (TierExtensionHost === "WebWorker") return "WebWorker";

	if (TierExtensionHost === "Disabled") return "None";

	return "CocoonNode";
}

/** Parse a comma/plus separated compile list into canonical values. */
function CompileOf(Value: string | undefined): CompileValue[] {
	if (!Value) return [];

	const Known: CompileValue[] = [
		"Server",

		"Static",

		"ExtensionHost",

		"ExtensionHostWorker",

		"IPC",

		"Desktop",
	];

	return Value.split(/[,+]/)
		.map((Each) => Each.trim())
		.filter((Each): Each is CompileValue =>
			(Known as string[]).includes(Each),
		);
}

/** Merge injected tiers and `Tier*` keys from `Env` over the generated `Tier` defaults. */
function TiersOf(
	Env: Record<string, string | undefined>,
): Record<string, string> {
	const Out: Record<string, string> = { ...Tier };

	// `globalThis.__LandTiers` is the runtime injection point used by tests and
	// host shells; accept both `IPC` and legacy `TierIPC` spellings.
	const Injected =
		(globalThis as { __LandTiers?: Record<string, unknown> }).__LandTiers ??
		{};

	for (const [Key, Value] of Object.entries(Injected)) {
		if (typeof Value !== "string" || Value.length === 0) continue;

		Out[Key.startsWith("Tier") && Key.length > 4 ? Key.slice(4) : Key] =
			Value;
	}

	for (const [Key, Value] of Object.entries(Env)) {
		if (
			Key.startsWith("Tier") &&
			Key.length > 4 &&
			typeof Value === "string" &&
			Value.length > 0
		) {
			Out[Key.slice(4)] = Value;
		}
	}

	return Out;
}

/** FNV-1a 32-bit hex digest, deterministic across runtimes. */
function DigestOf(Text: string): string {
	let Hash = 0x811c9dc5;

	for (let Index = 0; Index < Text.length; Index += 1) {
		Hash ^= Text.charCodeAt(Index);

		Hash = Math.imul(Hash, 0x01000193) >>> 0;
	}

	return Hash.toString(16).padStart(8, "0");
}

/**
 * Validate a route record against the route invariants.
 * Returns one message per violation, each naming the offending field.
 */
export function ValidateRoute(
	Route: Pick<
		Route,
		"Shell" | "Workbench" | "ExtensionHost" | "Transport" | "Compile"
	> & {
		readonly Axes?: RouteAxes;
	},
): string[] {
	const Errors: string[] = [];

	if (Route.Workbench === "Server") {
		if (Route.ExtensionHost !== "ServerNode") {
			Errors.push(
				`Workbench=Server requires ExtensionHost=ServerNode (got ${Route.ExtensionHost})`,
			);
		}

		if (Route.Transport !== "ServerWS") {
			Errors.push(
				`Workbench=Server requires Transport=ServerWS (got ${Route.Transport})`,
			);
		}

		if (!Route.Compile.includes("Server")) {
			Errors.push("Workbench=Server requires Compile including Server");
		}
	}

	if (
		Route.Transport === "ServerWS" &&
		Route.Workbench !== "Server" &&
		Route.Workbench !== "RemoteWeb"
	) {
		Errors.push(
			`Transport=ServerWS requires Workbench=Server|RemoteWeb (got ${Route.Workbench})`,
		);
	}

	if (
		(Route.Transport === "TauriIPC" ||
			Route.Transport === "TauriChannel" ||
			Route.Transport === "TauriEvents") &&
		Route.Shell !== "Tauri"
	) {
		Errors.push(
			`Transport=${Route.Transport} requires Shell=Tauri (got ${Route.Shell})`,
		);
	}

	if (Route.Transport === "VineGRPC" && Route.Shell !== "Tauri") {
		Errors.push(
			`Transport=VineGRPC requires Shell=Tauri (got ${Route.Shell})`,
		);
	}

	if (
		Route.Transport === "VineGRPCWeb" &&
		Route.Shell !== "Tauri" &&
		Route.Shell !== "Browser"
	) {
		Errors.push(
			`Transport=VineGRPCWeb requires Shell=Tauri|Browser (got ${Route.Shell})`,
		);
	}

	if (
		(Route.Transport === "VineGRPC" || Route.Transport === "VineGRPCWeb") &&
		Route.Workbench !== "Static" &&
		Route.Workbench !== "Bundled" &&
		Route.Workbench !== "Sky" &&
		Route.Workbench !== "Embedded"
	) {
		Errors.push(
			`Transport=${Route.Transport} requires Workbench=Static|Bundled|Sky|Embedded (got ${Route.Workbench})`,
		);
	}

	if (Route.Shell === "Electron" && Route.Transport !== "ElectronIPC") {
		Errors.push(
			`Shell=Electron requires Transport=ElectronIPC (got ${Route.Transport})`,
		);
	}

	if (Route.Shell !== "Electron" && Route.Transport === "ElectronIPC") {
		Errors.push(
			`Transport=ElectronIPC requires Shell=Electron (got ${Route.Shell})`,
		);
	}

	if (
		Route.ExtensionHost === "None" &&
		(Route.Compile.includes("ExtensionHost") ||
			Route.Compile.includes("ExtensionHostWorker"))
	) {
		Errors.push(
			"ExtensionHost=None forbids Compile including ExtensionHost or ExtensionHostWorker",
		);
	}

	if (
		Route.Workbench !== "Server" &&
		Route.Workbench !== "RemoteWeb" &&
		Route.Compile.includes("Server")
	) {
		Errors.push(
			`Workbench=${Route.Workbench} forbids Compile including Server`,
		);
	}

	if (
		Route.Transport === "WebSocketDirect" &&
		Route.Shell !== "Browser" &&
		Route.Shell !== "Tauri" &&
		Route.Shell !== "Node"
	) {
		Errors.push(
			`Transport=WebSocketDirect requires Shell=Browser|Tauri|Node (got ${Route.Shell})`,
		);
	}

	const Axes = Route.Axes;

	if (Axes !== undefined) {
		if (Axes.Windows === "Multi" && Route.Shell === "Node") {
			Errors.push(
				"Axes.Windows=Multi requires a windowed Shell (got Node)",
			);
		}

		if (Axes.Workspace === "Multi" && Route.Shell === "Node") {
			Errors.push(
				"Axes.Workspace=Multi requires a windowed Shell (got Node)",
			);
		}

		if (Axes.Hosts === "Multi" && Route.ExtensionHost === "None") {
			Errors.push(
				"Axes.Hosts=Multi requires ExtensionHost != None (got None)",
			);
		}

		if (
			Axes.Offline &&
			(Route.Shell === "Node" ||
				Route.Shell === "Electron" ||
				(Route.Workbench !== "Bundled" && Route.Workbench !== "Static"))
		) {
			Errors.push(
				`Axes.Offline requires Shell=Browser|Tauri and Workbench=Bundled|Static (got Shell=${Route.Shell}, Workbench=${Route.Workbench})`,
			);
		}
	}

	return Errors;
}

/**
 * Resolve the single route record from the manifest fields or the legacy
 * environment. Throws `Route.Refused: ...` when invariants fail.
 */
export function ResolveRoute(
	Env: Record<string, string | undefined> = CurrentEnv(),
): Route {
	const Manifest =
		Env["LandShell"] !== undefined ||
		Env["LandWorkbench"] !== undefined ||
		Env["LandExtensionHost"] !== undefined ||
		Env["LandTransport"] !== undefined ||
		Env["LandCompile"] !== undefined ||
		Env["LandRoute"] !== undefined;

	const Variant = Env["LandVariant"] ?? Env["Variant"] ?? DefaultVariant;

	const Profile = Env["LandProfile"] ?? Env["Profile"];

	const Preset = Env["LandRoute"]
		? (RoutePresets[Env["LandRoute"]!] ??
			RouteCatalog[Env["LandRoute"]!]?.Shape)
		: undefined;

	const CatalogEntry = Env["LandRoute"]
		? RouteCatalog[Env["LandRoute"]!]
		: undefined;

	if (Env["LandRoute"] && !Preset) {
		throw new Error(
			`Route.Refused: LandRoute '${Env["LandRoute"]}' is unknown (known: ${Object.keys(RoutePresets).join(", ")}, ${Object.keys(RouteCatalog).join(", ")})`,
		);
	}

	const NamedVariant = ShellVariants[Variant];

	// A legacy `Variant` value that is not a shell name may be a flavor
	// expression (`RustOnly+NodeFirst`): keep the default shell and record the
	// overlays, mirroring Maintain's `Build::Variant::Resolve`.
	const VariantFlavor =
		NamedVariant !== undefined
			? []
			: Variant.split(/[+,]/)
					.map((Each) => Each.trim())
					.filter(
						(Each) =>
							Each.length > 0 && Overlays[Each] !== undefined,
					);

	const Base: MappingRow = Manifest
		? {
				...(Preset ?? {}),

				...(Profile ? (Profiles[Profile] ?? {}) : {}),
			}
		: {
				...(NamedVariant ?? ShellVariants[DefaultVariant]!),

				...(Profile ? (Profiles[Profile] ?? {}) : {}),
			};

	const Flavor = (
		Env["LandFlavor"] ??
		Env["Flavor"] ??
		VariantFlavor.join("+")
	)
		.split(/[+,]/)
		.map((Each) => Each.trim())
		.filter((Each) => Each.length > 0);

	const Tiers = TiersOf(Env);

	let ProductFlavor =
		Env["ProductFlavor"] ?? Base.ProductFlavor ?? DefaultProductFlavor;

	for (const Name of Flavor) {
		const Overlay = Overlays[Name];

		if (!Overlay) continue;

		if (Env["ProductFlavor"] === undefined && Overlay.ProductFlavor) {
			ProductFlavor = Overlay.ProductFlavor;
		}

		for (const [Key, Value] of Object.entries(Overlay.Tiers ?? {})) {
			if (Env[`Tier${Key}`] === undefined) Tiers[Key] = Value;
		}
	}

	const Shell = (Env["LandShell"] ?? Base.Shell ?? "Tauri") as ShellValue;

	const Workbench = (Env["LandWorkbench"] ??
		Base.Workbench ??
		"Sky") as WorkbenchValue;

	const ExtensionHost = (Env["LandExtensionHost"] ??
		(Env["TierExtensionHost"] !== undefined
			? ExtensionHostOf(Env["TierExtensionHost"])
			: (Base.ExtensionHost ?? "CocoonNode"))) as ExtensionHostValue;

	const Transport = (Env["LandTransport"] ??
		Base.Transport ??
		"TauriChannel") as TransportValue;

	const LegacyCompile = Base.Compile ?? ["Static"];

	const Compile =
		Env["LandCompile"] !== undefined
			? CompileOf(Env["LandCompile"])
			: ExtensionHost === "None" && !Manifest
				? LegacyCompile.filter((Each) => Each !== "ExtensionHost")
				: LegacyCompile;

	// Route-inherent ExtensionHost tier: a route without an extension host
	// reports `Disabled`, every hosted route reports `Process`. An explicit
	// `TierExtensionHost`, injected tier or overlay delta still wins.
	const InjectedTiers =
		(globalThis as { __LandTiers?: Record<string, unknown> }).__LandTiers ??
		{};

	const OverlayTier =
		Flavor.some(
			(Each) => Overlays[Each]?.Tiers?.["ExtensionHost"] !== undefined,
		) === true;

	if (
		Env["TierExtensionHost"] === undefined &&
		InjectedTiers["ExtensionHost"] === undefined &&
		InjectedTiers["TierExtensionHost"] === undefined &&
		!OverlayTier
	) {
		Tiers["ExtensionHost"] =
			ExtensionHost === "None" ? "Disabled" : "Process";
	}

	const DefaultAxes: RouteAxes = {
		Hosts: "Single",

		Offline: false,

		Windows: "Single",

		Workspace: "Single",
	};

	const BaseAxes =
		CatalogEntry?.Axes ?? (Preset as MappingRow | undefined)?.Axes ?? {};

	const Axes: RouteAxes = {
		Hosts: (Env["LandHosts"] ??
			BaseAxes.Hosts ??
			DefaultAxes.Hosts) as HostMode,

		Offline:
			Env["LandOffline"] !== undefined
				? Env["LandOffline"] === "true" || Env["LandOffline"] === "1"
				: (BaseAxes.Offline ?? DefaultAxes.Offline),

		Windows: (Env["LandWindows"] ??
			BaseAxes.Windows ??
			DefaultAxes.Windows) as WindowMode,

		Workspace: (Env["LandWorkspace"] ??
			BaseAxes.Workspace ??
			DefaultAxes.Workspace) as WorkspaceMode,
	};

	const Name =
		Env["LandRoute"] ??
		(Profile ? ProfileRoutes[Profile] : undefined) ??
		Base.Name ??
		(Transport === "TauriEvents"
			? "Legacy"
			: Workbench === "Server" || Workbench === "RemoteWeb"
				? "Server"
				: Workbench === "Bundled"
					? Compile.includes("IPC")
						? "IPC"
						: "Bundled"
					: Workbench === "Static"
						? ExtensionHost === "None"
							? "Static"
							: "Sidecar"
						: "Sidecar");

	const Record = {
		Axes,

		Compile,

		ExtensionHost,

		Flavor,

		Name,

		ProductFlavor,

		Shell,

		Tiers,

		Transport,

		Variant,

		Workbench,
	};

	const Errors = ValidateRoute(Record);

	if (Errors.length > 0) {
		throw new Error(`Route.Refused: ${Errors.join("; ")}`);
	}

	const Canonical = JSON.stringify(Record);

	return { ...Record, Digest: DigestOf(Canonical) };
}

/** One renderer transport selection derived from the route. */
export interface TransportSelection {
	/** The renderer transport Wind uses (or `None` when Wind is not in the path). */
	readonly Renderer:
		| "TauriChannel"
		| "TauriEvents"
		| "VineGRPC"
		| "VineGRPCWeb"
		| "ServerWS"
		| "WebSocketDirect"
		| "ElectronIPC"
		| "None";

	/** Whether the legacy `sky://` event bridge (`ChannelEventBridge`) is active. */
	readonly LegacyEvents: boolean;

	/**
	 * Which `IMainProcessService` implementation the renderer uses:
	 * `TauriChannelClient` = the R5 renderer (vanilla `IPCClient`/`ChannelClient`
	 * over Tauri IPC binary framing, `TauriChannelClient.ts`) for vanilla
	 * workbench routes; `TauriMainProcessService` = Wind's channel bridge for the
	 * legacy `Sky` workbench / `TauriEvents` route; `GrpcChannelClient` = the
	 * RendererService gRPC client (`GrpcChannelClient.ts`) for the `VineGRPC` and
	 * `VineGRPCWeb` routes; `None` = not Wind's path.
	 */
	readonly MainProcessService:
		| "TauriChannelClient"
		| "TauriMainProcessService"
		| "GrpcChannelClient"
		| "None";
}

/**
 * Select the renderer transport from the route. The legacy `sky://` bridge is
 * active only for the legacy `Sky` workbench or an explicit `TauriEvents`
 * route; vanilla workbench routes (`Static`/`Bundled`) retire it and use the
 * R5 `TauriChannelClient` (`IMainProcessService`/`ChannelClient` over Tauri IPC
 * binary framing).
 */
export function SelectTransport(Route: Route): TransportSelection {
	if (Route.Transport === "TauriEvents") {
		return {
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriEvents",
		};
	}

	if (Route.Transport === "VineGRPC" || Route.Transport === "VineGRPCWeb") {
		return {
			LegacyEvents: false,

			MainProcessService: "GrpcChannelClient",

			Renderer:
				Route.Transport === "VineGRPC" ? "VineGRPC" : "VineGRPCWeb",
		};
	}

	if (Route.Transport === "TauriIPC" || Route.Transport === "TauriChannel") {
		const Sky = Route.Workbench === "Sky";

		return {
			LegacyEvents: Sky,

			MainProcessService: Sky
				? "TauriMainProcessService"
				: "TauriChannelClient",

			Renderer: "TauriChannel",
		};
	}

	if (Route.Transport === "ServerWS") {
		return {
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ServerWS",
		};
	}

	if (Route.Transport === "WebSocketDirect") {
		return {
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "WebSocketDirect",
		};
	}

	if (Route.Transport === "ElectronIPC") {
		return {
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ElectronIPC",
		};
	}

	return {
		LegacyEvents: false,

		MainProcessService: "None",

		Renderer: "None",
	};
}

/** Renderer plan for a route: transport selection plus the family flags. */
export interface RendererPlan {
	/** The renderer transport selected by `SelectTransport`. */
	readonly Renderer: TransportSelection["Renderer"];

	/** Whether the legacy `sky://` bridge is active. */
	readonly LegacyEvents: boolean;

	/** Which `IMainProcessService` the renderer uses (`None` when not Wind's path). */
	readonly MainProcessService: TransportSelection["MainProcessService"];

	/** The bridge Wind runs (`TauriChannelClient`, `TauriMainProcessService`, or the non-Wind renderer). */
	readonly Bridge:
		| "TauriChannelClient"
		| "TauriMainProcessService"
		| "GrpcChannelClient"
		| "ServerWS"
		| "WebSocketDirect"
		| "ElectronIPC"
		| "None";

	/** `true` when the route has no window/renderer (Shell Node: R33/R34 headless). */
	readonly Headless: boolean;

	/** `true` for embedded bundled workbench routes (R30/R31/R39/R43: Tauri + Bundled). */
	readonly Embedded: boolean;

	/** `true` for remote workbench routes (R12/R20/R28/R38: Workbench RemoteWeb). */
	readonly Remote: boolean;

	/** `true` for offline/PWA routes (R40). */
	readonly Offline: boolean;

	/** Window mode (R35 multi-window). */
	readonly Windows: WindowMode;

	/** Workspace mode (R36 multi-workspace). */
	readonly Workspace: WorkspaceMode;

	/** Extension-host mode (R16/R37 multi-host). */
	readonly Hosts: HostMode;
}

/**
 * Build the renderer plan for a route: the transport selection plus the
 * family flags (headless, embedded, remote, offline, multi-window/workspace/host)
 * that route branches read instead of re-deriving them.
 */
export function RendererPlan(Route: Route): RendererPlan {
	const Selection = SelectTransport(Route);

	const Bridge: RendererPlan["Bridge"] =
		Selection.MainProcessService === "GrpcChannelClient"
			? "GrpcChannelClient"
			: Selection.Renderer === "TauriChannel" ||
				  Selection.Renderer === "TauriEvents"
				? Selection.MainProcessService
				: Selection.Renderer;

	return {
		Bridge,

		Embedded:
			(Route.Workbench === "Bundled" || Route.Workbench === "Embedded") &&
			Route.Shell === "Tauri",

		Headless: Route.Shell === "Node",

		Hosts: Route.Axes.Hosts,

		LegacyEvents: Selection.LegacyEvents,

		MainProcessService: Selection.MainProcessService,

		Offline: Route.Axes.Offline,

		Remote: Route.Workbench === "RemoteWeb",

		Renderer: Selection.Renderer,

		Windows: Route.Axes.Windows,

		Workspace: Route.Axes.Workspace,
	};
}

/** Return one tier value from the resolved route, or `undefined` when absent. */
export function TierOf(Route: Route, Name: string): string | undefined {
	return Route.Tiers[Name];
}

/**
 * Resolve the shim level once: build-time `__LandTier_Shim__` define, then the
 * resolved `TierShim` value, then `"None"`.
 */
export function ShimLevelOf(Route: Route): ShimLevel {
	if (typeof __LandTier_Shim__ === "string" && __LandTier_Shim__.length > 0) {
		return __LandTier_Shim__ as ShimLevel;
	}

	const FromRoute = Route.Tiers["Shim"];

	if (typeof FromRoute === "string" && FromRoute.length > 0) {
		return FromRoute as ShimLevel;
	}

	return "None";
}

/** The route Wind resolved from the current build/runtime environment. */
export const WindRoute: Route = ResolveRoute();
