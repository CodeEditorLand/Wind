/**
 * # Wind/Source/Configuration/RouteCatalog.ts: the R1-R43 route catalog (Wind's mapping of every route).
 *
 * @module Configuration/RouteCatalog
 *
 * ## Contract
 *
 * - `RouteCatalog` maps every route id `R1`..`R43` to one `CatalogEntry`:
 *   `ID`, `Title`, `Shape` (the `Shell`/`Workbench`/`ExtensionHost`/`Transport`/
 *   `Compile` dimensions), optional `Axes` (`Windows`/`Workspace`/`Hosts`
 *   single/multi, `Offline`), `Status` (`wired` | `renderer` | `declared` |
 *   `legacy` | `deprecated`) and `Notes` naming the Mountain/Rest contract.
 * - Every entry is preserved as a mapping (nothing deleted); an entry whose
 *   shape is constrained by a route invariant carries the constraint in
 *   `Notes` (e.g. R34 headless worker maps to the R33 headless shape until the
 *   Workbench=Server invariant admits `WebWorker`).
 * - `ResolveRoute({ LandRoute: "R30" })` resolves the catalog shape through
 *   the single Route manifest; `CatalogEntry` shapes pass `ValidateRoute`.
 * - `MUST` keep ids unique and `R1`..`R43` complete; `Test/RouteFamilies.test.ts`
 *   proves it.
 *
 * ## Limits
 *
 * - Status describes Wind's renderer readiness, not Mountain's route branch:
 *   `renderer` means Wind's renderer selection is implemented and gated while
 *   Mountain's branch for that route is still pending; `wired` means the
 *   route is currently exercised end to end; `declared` means the mapping is
 *   preserved and gated here but the route is not wired.
 */

import type {
	CompileValue,
	ExtensionHostValue,
	RouteAxes,
	ShellValue,
	TransportValue,
	WorkbenchValue,
} from "./Route.js";

/** One route shape in the catalog. */
export interface CatalogShape {

	readonly Shell: ShellValue;

	readonly Workbench: WorkbenchValue;

	readonly ExtensionHost: ExtensionHostValue;

	readonly Transport: TransportValue;

	readonly Compile: readonly CompileValue[];
}

/** Renderer readiness of a catalogued route. */
export type CatalogStatus =
	"wired" | "renderer" | "declared" | "legacy" | "deprecated";

/** One catalogued route. */
export interface CatalogEntry {

	readonly ID: string;

	readonly Title: string;

	readonly Shape: CatalogShape;

	readonly Axes?: Partial<RouteAxes>;

	readonly Status: CatalogStatus;

	readonly Notes: string;
}

/** All 43 routes from the Route-Matrix, preserved as Wind mappings. */
export const RouteCatalog: Readonly<Record<string, CatalogEntry>> = {

	R1: {
		ID: "R1",

		Notes: "Pure Node server: Rest Flavor::Server; `serve.js --start-server` serves workbench + vanilla extension host; no Wind renderer.",

		Shape: {
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Shell: "Browser",

			Transport: "ServerWS",

			Workbench: "Server",
		},

		Status: "wired",

		Title: "Pure Node server (browser or headless)",
	},

	R10: {
		ID: "R10",

		Notes: "WebWorker extension host (`extensionHostWorker.js`, web extensions only, no Node APIs); renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHostWorker"],

			ExtensionHost: "WebWorker",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Tauri + browser workbench + WebWorker extension host",
	},

	R11: {
		ID: "R11",

		Notes: "Tauri + local server workbench proxied through Mountain (reverse proxy; still ServerWS/ServerNode).",

		Shape: {
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "Server",
		},

		Status: "declared",

		Title: "Tauri + local server workbench proxied through Mountain",
	},

	R12: {
		ID: "R12",

		Notes: "Tauri + static workbench + remote vscode-server over WebSocket/tunnel; vanilla workbench owns the ServerWS channel client; Wind renderer not in the path.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "RemoteWeb",
		},

		Status: "declared",

		Title: "Tauri + static workbench + remote vscode-server",
	},

	R13: {
		ID: "R13",

		Notes: "Node server + Sky shell served statically loading the workbench from the server URL (hybrid dev route).",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Node",

			Transport: "WebSocketDirect",

			Workbench: "Sky",
		},

		Status: "declared",

		Title: "Node server + Sky shell",
	},

	R14: {
		ID: "R14",

		Notes: "Tauri + bundled workbench + Cocoon child + TauriChannel + IPC compile (no HTTP server); Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["IPC"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Bundled",
		},

		Status: "renderer",

		Title: "Tauri + bundled workbench + Cocoon child + TauriIPC + IPC compile",
	},

	R15: {
		ID: "R15",

		Notes: "Browser + standalone Cocoon over WebSocket (Mist/B7-S6 direct path); Wind transport `WebSocketDirect` is the `MistWebSocketTransport` tier, browser owns the renderer client.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Browser",

			Transport: "WebSocketDirect",

			Workbench: "Static",
		},

		Status: "legacy",

		Title: "Browser + standalone Cocoon over WebSocket (Mist)",
	},

	R16: {
		Axes: { Hosts: "Multi" },

		ID: "R16",

		Notes: "Multi-host: N extension hosts share one main-thread peer; Mountain routes by host kind; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Multi-host extension hosts",
	},

	R17: {
		ID: "R17",

		Notes: "Server extension host + Tauri renderer transport (hybrid): modeled as Static workbench + ServerNode ext host + TauriChannel; ServerWS invariant unchanged.",

		Shape: {
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Server",
		},

		Status: "renderer",

		Title: "Server extension host + Tauri renderer transport",
	},

	R18: {
		ID: "R18",

		Notes: "Grove WASM in webview/worker (no Node sidecar; WASM extensions only); browser polyfill renderer.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "GroveWASM",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "declared",

		Title: "Grove WASM in webview/worker",
	},

	R19: {
		ID: "R19",

		Notes: "Static workbench, no extension host, no server (docs/preview/disabled mode); browser polyfill renderer.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "None",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "declared",

		Title: "Static workbench, no ext host, no server",
	},

	R2: {
		ID: "R2",

		Notes: "Tauri shell + vanilla server: Mountain spawns SideCar Node `serve.js` and points the webview at the server URL; no Cocoon/Wind bridge.",

		Shape: {
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "Server",
		},

		Status: "declared",

		Title: "Tauri webview + vanilla Node server",
	},

	R20: {
		ID: "R20",

		Notes: "Remote/tunnel: vanilla remote server + browser/Tauri shell; remote extension host; vanilla workbench owns ServerWS; Wind renderer not in the path.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "RemoteWeb",
		},

		Status: "declared",

		Title: "Remote/tunnel",
	},

	R21: {
		ID: "R21",

		Notes: "Browser workbench + WebWorker extension host (web extensions only); browser polyfill renderer.",

		Shape: {
			Compile: ["Static", "ExtensionHostWorker"],

			ExtensionHost: "WebWorker",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "declared",

		Title: "Browser workbench + WebWorker extension host",
	},

	R22: {
		ID: "R22",

		Notes: "Bundled workbench + WebWorker extension host; browser polyfill renderer.",

		Shape: {
			Compile: ["Static", "ExtensionHostWorker"],

			ExtensionHost: "WebWorker",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Bundled",
		},

		Status: "declared",

		Title: "Bundled browser workbench + WebWorker extension host",
	},

	R23: {
		ID: "R23",

		Notes: "Tauri + bundled workbench + WebWorker extension host; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHostWorker"],

			ExtensionHost: "WebWorker",

			Shell: "Browser",

			Transport: "None",

			Workbench: "Bundled",
		},

		Status: "renderer",

		Title: "Tauri + bundled workbench + WebWorker extension host",
	},

	R24: {
		ID: "R24",

		Notes: "NodeBridge vs Rust parent for the Cocoon hop: NodeBridge = Cocoon Node shim forwarding MainContext to Mountain; Rust parent pending. Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "NodeBridge vs Rust parent",
	},

	R25: {
		ID: "R25",

		Notes: "TauriEvents legacy `sky://` event bridge only (legacy Sky workbench); retired for vanilla workbench routes.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriEvents",

			Workbench: "Sky",
		},

		Status: "legacy",

		Title: "TauriEvents legacy bridge",
	},

	R26: {
		ID: "R26",

		Notes: "TauriChannel renderer: Wind `TauriMainProcessService` (Sky) or `TauriChannelClient` (vanilla workbench) over Tauri IPC.",

		Shape: {
			Compile: ["IPC"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriChannel",

			Workbench: "Static",
		},

		Status: "wired",

		Title: "TauriChannel",
	},

	R27: {
		ID: "R27",

		Notes: "Server proxied through Mountain (still ServerWS/ServerNode); vanilla workbench owns the channel client.",

		Shape: {
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "Server",
		},

		Status: "declared",

		Title: "Server proxied through Mountain",
	},

	R28: {
		ID: "R28",

		Notes: "Remote extension host over WebSocket/tunnel; vanilla workbench owns ServerWS; Wind renderer not in the path.",

		Shape: {
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "Server",
		},

		Status: "declared",

		Title: "Remote extension host",
	},

	R29: {
		ID: "R29",

		Notes: "Server + external browser (pure Node server, browser tab); no Wind renderer.",

		Shape: {
			Compile: ["Server"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "Server",
		},

		Status: "wired",

		Title: "Server + external browser",
	},

	R3: {
		ID: "R3",

		Notes: "Sidecar: Mountain serves the static tree and spawns Cocoon (vanilla extensionHostProcess.js); renderer uses TauriMainProcessService for the Sky workbench.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "wired",

		Title: "Tauri webview + static workbench + Cocoon node extension host",
	},

	R30: {
		ID: "R30",

		Notes: "Embedded workbench: Mountain embeds the bundled workbench assets (Tauri asset/embed protocol) and the webview loads them; Wind renderer `TauriChannelClient`; `vscode-file://` reads route through Mountain `Channel.FileRead` (Rest `Rewrite/Polyfill/FileProtocol.ts`).",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Embedded",
		},

		Status: "renderer",

		Title: "Embedded",
	},

	R31: {
		ID: "R31",

		Notes: "Minimal embedded: embedded bundled workbench with no extension host; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "None",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Embedded",
		},

		Status: "renderer",

		Title: "Minimal embedded",
	},

	R32: {
		ID: "R32",

		Notes: "Cocoon in-process (no child isolation); Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonInProcess",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Bundled",
		},

		Status: "renderer",

		Title: "Cocoon in-process",
	},

	R33: {
		ID: "R33",

		Notes: "Headless extension host: Shell Node, vanilla server, no window/renderer; Wind renderer plan `Headless: true`, `MainProcessService: None`.",

		Shape: {
			Compile: ["ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Node",

			Transport: "WebSocketDirect",

			Workbench: "None",
		},

		Status: "declared",

		Title: "Headless extension host",
	},

	R34: {
		ID: "R34",

		Notes: "Headless WebWorker extension host: mapped to the R33 headless shape until the Workbench=Server invariant admits `ExtensionHost=WebWorker`; preserved as a mapping.",

		Shape: {
			Compile: ["ExtensionHostWorker"],

			ExtensionHost: "WebWorker",

			Shell: "Node",

			Transport: "None",

			Workbench: "None",
		},

		Status: "declared",

		Title: "Headless worker extension host",
	},

	R35: {
		Axes: { Windows: "Multi" },

		ID: "R35",

		Notes: "Multi-window: Mountain opens N webview windows over one main-thread peer; Wind renderer `TauriChannelClient` per window.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Multi-window",
	},

	R36: {
		Axes: { Workspace: "Multi" },

		ID: "R36",

		Notes: "Multi-workspace: several workspaces in one window; Mountain routes workspace channels; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Multi-workspace",
	},

	R37: {
		Axes: { Hosts: "Multi" },

		ID: "R37",

		Notes: "Multi-host: per-workspace/extension/worker/remote hosts; Mountain routes by host kind; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHostWorker"],

			ExtensionHost: "WebWorker",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Multi-host",
	},

	R38: {
		ID: "R38",

		Notes: "Remote tunnel: vanilla remote server/tunnel over WebSocket; vanilla workbench owns ServerWS; Wind renderer not in the path.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "ServerNode",

			Shell: "Tauri",

			Transport: "ServerWS",

			Workbench: "RemoteWeb",
		},

		Status: "declared",

		Title: "Remote tunnel",
	},

	R39: {
		ID: "R39",

		Notes: "Portable single-file: bundled workbench in a single-file shell; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Embedded",
		},

		Status: "renderer",

		Title: "Portable single-file",
	},

	R4: {
		ID: "R4",

		Notes: "Static workbench, no extension host: Mountain localhost static tree, no Cocoon spawn; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "None",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Tauri webview + static workbench, no extension host",
	},

	R40: {
		Axes: { Offline: true },

		ID: "R40",

		Notes: "Offline/PWA: browser shell with bundled workbench and offline cache (service worker cache named by Wind's `__INCREMENT__` build id from Defines.ts); no Tauri renderer.",

		Shape: {
			Compile: ["Static", "ExtensionHostWorker"],

			ExtensionHost: "WebWorker",

			Shell: "Browser",

			Transport: "None",

			Workbench: "Bundled",
		},

		Status: "declared",

		Title: "Offline/PWA",
	},

	R41: {
		ID: "R41",

		Notes: "Dev hot reload: browser Sky shell against the dev server; browser polyfill renderer.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "declared",

		Title: "Dev hot reload",
	},

	R42: {
		ID: "R42",

		Notes: "Test/smoke: bundled workbench in the Tauri shell; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Test/smoke",
	},

	R43: {
		ID: "R43",

		Notes: "Minimal shell: bundled workbench with no extension host; Wind renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "None",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Minimal shell",
	},

	R5: {
		ID: "R5",

		Notes: "R5 IPC: Wind renderer `TauriChannelClient` (`MountainChannelFrame` binary framing) + Cocoon node ext host; Mountain R5 branch (`MountainChannelFrame` command/event, generated MainContext handlers) pending.",

		Shape: {
			Compile: ["IPC"],

			ExtensionHost: "CocoonNode",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Tauri IPC route (own VS Code IPC inside Tauri)",
	},

	R6: {
		ID: "R6",

		Notes: "Grove WASM extension host (API parity unfinished); Wind renderer `TauriChannelClient` for the vanilla workbench.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "GroveWASM",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "declared",

		Title: "Tauri webview + Cocoon/WASM extension host variant",
	},

	R7: {
		ID: "R7",

		Notes: "Legacy Electron/Sky Electron workbench (`debug-electron`); not a target; preserved as a mapping.",

		Shape: {
			Compile: ["Desktop"],

			ExtensionHost: "ServerNode",

			Shell: "Electron",

			Transport: "ElectronIPC",

			Workbench: "Desktop",
		},

		Status: "deprecated",

		Title: "Legacy Electron / Sky Electron workbench",
	},

	R8: {
		ID: "R8",

		Notes: "Browser with Sky shell (Browser/BrowserProxy); browser polyfill IPC, no Tauri renderer.",

		Shape: {
			Compile: ["Static"],

			ExtensionHost: "None",

			Shell: "Browser",

			Transport: "None",

			Workbench: "Sky",
		},

		Status: "wired",

		Title: "Browser with Sky shell (Browser/BrowserProxy)",
	},

	R9: {
		ID: "R9",

		Notes: "Cocoon in-process (shim imports vanilla extension host in the same Node process); renderer `TauriChannelClient`.",

		Shape: {
			Compile: ["Static", "ExtensionHost"],

			ExtensionHost: "CocoonInProcess",

			Shell: "Tauri",

			Transport: "TauriIPC",

			Workbench: "Static",
		},

		Status: "renderer",

		Title: "Tauri + static workbench + Cocoon in-process",
	},
};
