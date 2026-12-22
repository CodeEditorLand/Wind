/**
 * # Wind/Source/IPC/ChannelEvent.ts: maps channel events to `sky://` Tauri event wires and payload reshapers.
 *
 * @module Wind/IPC/ChannelEvent
 *
 * ## Contract
 *
 * - `ChannelEventBridge` maps a channel name to its event methods, each holding a `sky://` wire name and an optional `Map(Payload) -> unknown`.
 * - The channel → event → wire rows come from `Generated/ChannelEvent.ts` (`ChannelEventRows`), derived by `Maintain Codegen Sync` from `SkyEvent.rs`, `Channel.rs` and the Mountain `sky://` emit sites.
 * - Only payload reshapers are authored here (`Reshapers`): `localPty` maps Mountain payloads to VS Code shapes: `onProcessData` maps `{ id, data }` to `{ id, event: data ?? "" }`, `onProcessExit` maps `{ id, code }` to `{ id, event: code ?? 0 }`, and `onProcessReady` maps `{ id, pid }` to `{ id, event: { cwd: "", pid: pid ?? 0, windowsPty: undefined } }`.
 * - Each `Map` returns `undefined` when the payload lacks a numeric `id`.
 *
 * ## Limits
 *
 * - Without an entry the subscription has no wire and never fires; no channel server exists, so Tauri `app.emit` events are the only substrate.
 * - Shared by `Service/TauriMainProcessService.ts` and Sky's `Polyfill/IPC/Renderer/Shim.ts` so both see the same table.
 */

import { ChannelEventRows } from "./Generated/ChannelEvent.js";

/** One channel event and the Tauri event wire that feeds it. */
type ChannelEventBridgeEntry = {

	/** `sky://` wire name emitted by Mountain. */
	Channel: string;

	/** Optional payload reshaper from the Tauri payload to the renderer service shape. */
	Map?: (Payload: unknown) => unknown;
};

/** Authored payload reshapers keyed by channel → event method. */
const Reshapers: Record<
	string,

	Record<string, (Payload: unknown) => unknown>
> = {

	localPty: {
		// VS Code's `IPtyService.onProcessData` expects
		// `{ id: number, event: IProcessDataEvent | string }` per
		// `vs/platform/terminal/common/terminal.ts`. Mountain emits
		// `{ id, data }` from `Environment/TerminalProvider.rs::PTYReader`.
		// Re-key `data` → `event` to match.
		onProcessData: (P) => {
			const Obj = P as { id?: number; data?: string } | undefined;

			if (!Obj || typeof Obj.id !== "number") return undefined;

			return { event: Obj.data ?? "", id: Obj.id };
		},

		onProcessExit: (P) => {
			const Obj = P as { id?: number; code?: number } | undefined;

			if (!Obj || typeof Obj.id !== "number") return undefined;

			return { event: Obj.code ?? 0, id: Obj.id };
		},

		// Listen on `sky://terminal/create` because that's when Mountain
		// spawns the PTY (same moment the process is "ready" from the
		// renderer's POV - the workbench uses this event to drive xterm
		// MOUNT and start consuming `onProcessData`). The `processId`
		// channel exists separately for extension-host PID notifications
		// from Cocoon - not the same signal.
		onProcessReady: (P) => {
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
};

/** Channel name → event name → wire, joined from the generated rows and authored reshapers. */
const Bridge: Record<string, Record<string, ChannelEventBridgeEntry>> = {};

for (const [Channel, Events] of Object.entries(ChannelEventRows)) {

	const Out: Record<string, ChannelEventBridgeEntry> = {};

	for (const [Event, Row] of Object.entries(Events)) {
		const Map = Reshapers[Channel]?.[Event];

		Out[Event] = Map
			? { Channel: Row.Channel, Map }

			: { Channel: Row.Channel };
	}

	Bridge[Channel] = Out;
}

export const ChannelEventBridge: Record<
	string,

	Record<string, ChannelEventBridgeEntry>
> = Bridge;
