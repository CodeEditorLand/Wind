/**
 * @module Wind/IPC/ChannelEvent
 * @description
 * Channel-event → `sky://` Tauri event mapping.
 *
 * Stock VS Code's `Channel.listen("foo")` returns a streaming `Event<T>`
 * fed by the channel server. We don't run a channel server - Tauri's
 * `app.emit("sky://X", payload)` is the wire substrate. Each channel
 * event the workbench subscribes to maps to a `sky://` Tauri event name
 * plus an optional `Map` function that reshapes the Tauri payload into
 * the shape the renderer-side service expects. Without an entry the
 * subscription has no wire and never fires.
 *
 * One table, two readers: `Service/TauriMainProcessService.ts` and Sky's
 * `Polyfill/IPC/Renderer/Shim.ts` (the binary-IPC loopback the compiled
 * workbench actually talks to) both import it, so the channel-event surface
 * cannot drift between them.
 */

import SkyEvent from "./SkyEvent.js";

/** One channel event and the Tauri event wire that feeds it. */
export type ChannelEventBridgeEntry = {
	Channel: string;

	Map?: (Payload: unknown) => unknown;
};

/** Channel name → event name → wire. */
export const ChannelEventBridge: Record<
	string,
	Record<string, ChannelEventBridgeEntry>
> = {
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

				return { id: Obj.id, event: Obj.data ?? "" };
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
					id: Obj.id,

					event: {
						pid: Obj.pid ?? 0,

						cwd: "",

						windowsPty: undefined,
					},
				};
			},
		},

		onProcessExit: {
			Channel: SkyEvent.TerminalExit,

			Map: (P) => {
				const Obj = P as { id?: number; code?: number } | undefined;

				if (!Obj || typeof Obj.id !== "number") return undefined;

				return { id: Obj.id, event: Obj.code ?? 0 };
			},
		},
	},

	// Mountain emits `sky://terminal/create` and `sky://terminal/exit`
	// (BATCH-19 Part B). Exposing them on the `terminal` channel as
	// `onTerminalCreate`/`onTerminalExit` lets workbench components
	// (the terminal panel, ITerminalInstanceService) learn about
	// lifecycle transitions without polling.
	terminal: {
		onTerminalData: { Channel: SkyEvent.TerminalData },

		onTerminalCreate: { Channel: SkyEvent.TerminalCreate },

		onTerminalExit: { Channel: SkyEvent.TerminalExit },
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

	localFilesystem: {
		fileChange: { Channel: SkyEvent.VFSFileChange },
	},

	configuration: {
		onDidChangeConfiguration: { Channel: SkyEvent.ConfigurationChanged },
	},

	// Mountain emits `sky://workspaces/changed` with
	// `{ added, removed, folders }` whenever the folder set mutates
	// (BATCH-14 broadcast variant). Wind subscribes so the workbench's
	// workspace service and recent-folders UI see the change the same
	// tick that Cocoon sees its `$deltaWorkSpaceFolders` notification.
	workspaces: {
		onDidChangeWorkspaceFolders: { Channel: SkyEvent.WorkSpacesChanged },
	},

	lifecycle: {
		onWillShutdown: { Channel: SkyEvent.LifecycleWillShutdown },

		onDidChangePhase: { Channel: SkyEvent.LifecyclePhaseChanged },
	},
};

export default ChannelEventBridge;
