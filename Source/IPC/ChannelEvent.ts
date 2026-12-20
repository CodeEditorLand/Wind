/**
 * # Wind/Source/IPC/ChannelEvent.ts: maps channel events to `sky://` Tauri event wires and payload reshapers.
 *
 * @module Wind/IPC/ChannelEvent
 *
 * ## Contract
 *
 * - `ChannelEventBridge` maps a channel name to its event methods, each holding a `SkyEvent` wire name and an optional `Map(Payload) -> unknown`.
 * - Entries cover `configuration`, `extensions`, `lifecycle`, `localFilesystem`, `localPty`, `terminal` and `workspaces`.
 * - `localPty` reshares Mountain payloads to VS Code shapes: `onProcessData` maps `{ id, data }` to `{ id, event: data ?? "" }`, `onProcessExit` maps `{ id, code }` to `{ id, event: code ?? 0 }`, and `onProcessReady` maps `{ id, pid }` to `{ id, event: { cwd: "", pid: pid ?? 0, windowsPty: undefined } }`.
 * - Each `Map` returns `undefined` when the payload lacks a numeric `id`.
 *
 * ## Limits
 *
 * - Without an entry the subscription has no wire and never fires; no channel server exists, so Tauri `app.emit` events are the only substrate.
 * - Shared by `Service/TauriMainProcessService.ts` and Sky's `Polyfill/IPC/Renderer/Shim.ts` so both see the same table.
 */

import SkyEvent from "./SkyEvent.js";

/** One channel event and the Tauri event wire that feeds it. */
type ChannelEventBridgeEntry = {

	/** `SkyEvent` wire name emitted by Mountain. */
	Channel: string;

	/** Optional payload reshaper from the Tauri payload to the renderer service shape. */
	Map?: (Payload: unknown) => unknown;
};

/** Channel name → event name → wire. */
export const ChannelEventBridge: Record<
	string,

	Record<string, ChannelEventBridgeEntry>
> = {

	configuration: {
		onDidChangeConfiguration: { Channel: SkyEvent.ConfigurationChanged },
	},

	// Mountain emits `sky://extensions/installed` with
	// `{ identifier, version, location }` (ExtensionInstall.rs +
	// ScanAndPopulateExtensions.rs) and `sky://extensions/uninstalled`
	// with `{ identifier, location }` (ExtensionUninstall.rs) so the
	// Extensions sidebar refreshes without polling `getInstalled`.
	extensions: {
		onDidInstallExtension: { Channel: SkyEvent.ExtensionsInstalled },

		onDidUninstallExtension: { Channel: SkyEvent.ExtensionsUninstalled },
	},

	lifecycle: {
		onDidChangePhase: { Channel: SkyEvent.LifecyclePhaseChanged },

		onWillShutdown: { Channel: SkyEvent.LifecycleWillShutdown },
	},

	localFilesystem: {
		fileChange: { Channel: SkyEvent.VFSFileChange },
	},

	localPty: {
		// VS Code's `IPtyService.onProcessData` expects
		// `{ id: number, event: IProcessDataEvent | string }` per
		// `vs/platform/terminal/common/terminal.ts`. Mountain emits
		// `{ id, data }` from `Environment/TerminalProvider.rs::PTYReader`.
		// Re-key `data` → `event` to match.
		onProcessData: {
			Channel: SkyEvent.TerminalData,

			Map: (P) => {
				const Obj = P as { id?: number; data?: string } | undefined;

				if (!Obj || typeof Obj.id !== "number") return undefined;

				return { event: Obj.data ?? "", id: Obj.id };
			},
		},

		onProcessExit: {
			Channel: SkyEvent.TerminalExit,

			Map: (P) => {
				const Obj = P as { id?: number; code?: number } | undefined;

				if (!Obj || typeof Obj.id !== "number") return undefined;

				return { event: Obj.code ?? 0, id: Obj.id };
			},
		},

		// Listen on `sky://terminal/create` because that's when Mountain
		// spawns the PTY (same moment the process is "ready" from the
		// renderer's POV - the workbench uses this event to drive xterm
		// MOUNT and start consuming `onProcessData`). The `processId`
		// channel exists separately for extension-host PID notifications
		// from Cocoon - not the same signal.
		onProcessReady: {
			Channel: SkyEvent.TerminalCreate,

			Map: (P) => {
				const Obj = P as { id?: number; pid?: number } | undefined;

				if (!Obj || typeof Obj.id !== "number") return undefined;

				return {
					event: {
						cwd: "",

						pid: Obj.pid ?? 0,

						windowsPty: undefined,
					},

					id: Obj.id,
				};
			},
		},
	},

	// Mountain emits `sky://terminal/create` and `sky://terminal/exit`.
	// Exposing them on the `terminal` channel as `onTerminalCreate`/`onTerminalExit` lets workbench components (the terminal panel, ITerminalInstanceService) learn about lifecycle transitions without polling.
	terminal: {
		onTerminalCreate: { Channel: SkyEvent.TerminalCreate },

		onTerminalData: { Channel: SkyEvent.TerminalData },

		onTerminalExit: { Channel: SkyEvent.TerminalExit },
	},

	// Mountain emits `sky://workspaces/changed` with
	// `{ added, removed, folders }` whenever the folder set mutates.
	// Wind subscribes so the workbench's workspace service and
	// recent-folders UI see the change the same tick that Cocoon sees
	// its `$deltaWorkSpaceFolders` notification.
	workspaces: {
		onDidChangeWorkspaceFolders: { Channel: SkyEvent.WorkSpacesChanged },
	},
};
