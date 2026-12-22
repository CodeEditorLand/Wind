/**
 * # Wind/Source/IPC/ChannelEvent.ts: maps channel events to `sky://` Tauri event wires and payload reshapers.
 *
 * @module Wind/IPC/ChannelEvent
 *
 * ## Contract
 *
 * - `ChannelEventBridge` maps a channel name to its event methods, each holding a `sky://` wire name and an optional `Map(Payload) -> unknown`.
 * - The channel → event → wire rows come from `Generated/ChannelEvent.ts` (`ChannelEventRows`), derived by `Maintain Codegen Sync` from `SkyEvent.rs`, `Channel.rs` and the Mountain `sky://` emit sites, merged with the authored `ExtraRows` for Mountain-emitted events the generated bindings do not yet carry: `extensions.onDidInstallExtensions`/`onInstallExtension`/`onUninstallExtension`, `file.fileChange`, `localPty.onDidChangeProperty` and `storage.onDidChangeStorage`.
 * - Only payload reshapers are authored here (`Reshapers`): `localPty` maps Mountain payloads to VS Code shapes: `onProcessData` maps `{ id, data }` to `{ id, event: data ?? "" }`, `onProcessExit` maps `{ id, code }` to `{ id, event: code ?? 0 }`, `onProcessReady` maps `{ id, pid }` to `{ id, event: { cwd: "", pid: pid ?? 0, windowsPty: undefined } }`, and `onDidChangeProperty` maps `{ id, property, value }` to `{ id, property: { type, value } }`.
 * - `localFilesystem.fileChange`/`file.fileChange` maps `sky://vfs/fileChange` to VS Code's `IFileChange[]`: `{ kind, path }` becomes `[{ resource: { scheme: "file", path }, type }]` (`change`/`updated`=0, `create`/`created`/`added`=1, `delete`/`deleted`=2), and a payload that already carries a `changes` array is passed through.
 * - `storage.onDidChangeStorage` passes `{ changed, deleted }` arrays through unchanged, and maps Mountain's key-level `{ scope, key, deleted }` to `{ changed: [], deleted: [key] }` for deletions; a key-level update carries no value and is dropped (`undefined`).
 * - `extensions` install/uninstall events reshape `{ identifier, location, version }` to VS Code's install/uninstall event shapes.
 * - Each `Map` returns `undefined` when the payload lacks the fields its target shape needs.
 *
 * ## Limits
 *
 * - Without an entry the subscription has no wire and never fires; no channel server exists, so Tauri `app.emit` events are the only substrate.
 * - Shared by `Service/TauriMainProcessService.ts` and Sky's `Polyfill/IPC/Renderer/Shim.ts` so both see the same table.
 * - `storage.onDidChangeStorage` cannot surface a key-level update's new value because Mountain's `sky://storage/changed` payload omits it.
 */

import { ChannelEventRows } from "./Generated/ChannelEvent.js";

import SkyEvent from "./SkyEvent.js";

/** One channel event and the Tauri event wire that feeds it. */
type ChannelEventBridgeEntry = {

	/** `sky://` wire name emitted by Mountain. */
	Channel: string;

	/** Optional payload reshaper from the Tauri payload to the renderer service shape. */
	Map?: (Payload: unknown) => unknown;
};

/** Map a `sky://vfs/fileChange` payload to VS Code's `IFileChange[]`. */
function MapFileChanges(Payload: unknown): unknown {

	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as { changes?: unknown; kind?: unknown; path?: unknown };

	// `MainThreadFileSystemShape.$onFileSystemChange` forwards an already
	// shaped batch as `{ changes, handle }`.
	if (Array.isArray(Obj.changes)) return Obj.changes;

	if (typeof Obj.path !== "string") return undefined;

	const Kind = typeof Obj.kind === "string" ? Obj.kind.toLowerCase() : "";

	// VS Code's FileChangeType: UPDATED = 0, ADDED = 1, DELETED = 2.
	const Type =
		Kind === "change" || Kind === "updated"
			? 0
			: Kind === "create" || Kind === "created" || Kind === "added"
				? 1
				: Kind === "delete" || Kind === "deleted"
					? 2
					: undefined;

	if (Type === undefined) return undefined;

	let Path = Obj.path.replace(/\\/g, "/");

	if (/^[A-Za-z]:\//.test(Path)) {
		Path = `/${Path}`;
	}

	return [{ resource: { path: Path, scheme: "file" }, type: Type }];
}

/** Numeric Mountain terminal property ids mapped to VS Code's string enum. */
const TerminalPropertyNames: Record<number, string> = {
	0: "cwd",

	2: "title",

	3: "title",

	4: "resolvedShellLaunchConfig",

	5: "shellType",
};

/** Map `sky://terminal/property-changed` to `IPtyService.onDidChangeProperty`. */
function MapProcessProperty(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as { id?: unknown; property?: unknown; value?: unknown };

	if (typeof Obj.id !== "number") return undefined;

	if (Obj.property && typeof Obj.property === "object") {
		const Property = Obj.property as { type?: unknown; value?: unknown };

		if (typeof Property.type === "string") {
			return {
				id: Obj.id,
				property: { type: Property.type, value: Property.value },
			};
		}

		return undefined;
	}

	if (typeof Obj.property === "number") {
		const Type = TerminalPropertyNames[Obj.property];

		if (!Type) return undefined;

		return { id: Obj.id, property: { type: Type, value: Obj.value } };
	}

	if (typeof Obj.property === "string") {
		return { id: Obj.id, property: { type: Obj.property, value: Obj.value } };
	}

	return undefined;
}

/** Map `sky://storage/changed` to VS Code's `ISerializableItemsChangeEvent`. */
function MapStorageChange(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as { changed?: unknown; deleted?: unknown; key?: unknown };

	// Already in the workbench shape (e.g. forwarded `storage:onDidChangeItems`
	// arguments).
	if (Array.isArray(Obj.changed) || Array.isArray(Obj.deleted)) return Payload;

	// Mountain's `StorageProvider` emits one key per event:
	// `{ scope, key, deleted }`.
	if (typeof Obj.key === "string") {
		if (Obj.deleted === true) {
			return { changed: [], deleted: [Obj.key] };
		}

		// A non-delete event carries no value; dropping beats fabricating one.
		return undefined;
	}

	return undefined;
}

/** Normalize an extension identifier (`string` or `{ id }`) to `{ id }`. */
function ExtensionIdentifier(Value: unknown): { id: string } | undefined {
	if (typeof Value === "string" && Value) return { id: Value };

	if (Value && typeof Value === "object") {
		const Id = (Value as { id?: unknown }).id;

		if (typeof Id === "string" && Id) return { id: Id };
	}

	return undefined;
}

/** Map `sky://extensions/installed` to `InstallExtensionEvent`. */
function MapInstallExtensionEvent(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as {
		identifier?: unknown;

		location?: unknown;

		version?: unknown;
	};

	const Identifier = ExtensionIdentifier(Obj.identifier);

	if (!Identifier) return undefined;

	return {
		identifier: Identifier,

		profileLocation: undefined,

		source: typeof Obj.location === "string" ? Obj.location : undefined,

		version: typeof Obj.version === "string" ? Obj.version : undefined,
	};
}

/** Map `sky://extensions/installed` to `readonly InstallExtensionResult[]`. */
function MapInstallExtensionsEvent(Payload: unknown): unknown {
	const Event = MapInstallExtensionEvent(Payload);

	if (!Event) return undefined;

	return [
		{
			...(Event as Record<string, unknown>),

			// InstallOperation.Install (VS Code's enum: None=1, Install=2).
			operation: 2,
		},
	];
}

/** Map `sky://extensions/uninstalled` to `UninstallExtensionEvent`. */
function MapUninstallExtensionEvent(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Identifier = ExtensionIdentifier(
		(Payload as { identifier?: unknown }).identifier,
	);

	if (!Identifier) return undefined;

	return { identifier: Identifier, profileLocation: undefined };
}

/** Authored payload reshapers keyed by channel → event method. */
const Reshapers: Record<
	string,
	Record<string, (Payload: unknown) => unknown>
> = {
	extensions: {
		onDidInstallExtension: MapInstallExtensionEvent,

		onDidInstallExtensions: MapInstallExtensionsEvent,

		onDidUninstallExtension: MapUninstallExtensionEvent,

		onInstallExtension: MapInstallExtensionEvent,

		onUninstallExtension: MapUninstallExtensionEvent,
	},

	file: {
		fileChange: MapFileChanges,
	},

	localFilesystem: {
		fileChange: MapFileChanges,
	},

	localPty: {
		onDidChangeProperty: MapProcessProperty,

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

	storage: {
		onDidChangeStorage: MapStorageChange,
	},
};

/**
 * Mountain-emitted channel events the generated bindings do not yet carry.
 * Wires are existing `SkyEvent` entries, so no new `sky://` name is invented.
 */
const ExtraRows: Record<string, Record<string, string>> = {
	extensions: {
		onDidInstallExtensions: SkyEvent.ExtensionsInstalled,

		onInstallExtension: SkyEvent.ExtensionsInstalled,

		onUninstallExtension: SkyEvent.ExtensionsUninstalled,
	},

	file: {
		fileChange: SkyEvent.VFSFileChange,
	},

	localPty: {
		onDidChangeProperty: SkyEvent.TerminalPropertyChanged,
	},

	storage: {
		onDidChangeStorage: SkyEvent.StorageChanged,
	},
};

/** Channel name → event name → wire, joined from the generated rows, authored extras and reshapers. */
const Bridge: Record<string, Record<string, ChannelEventBridgeEntry>> = {};

/** Insert one channel-event row, attaching its authored reshaper when present. */
const AddRow = (Channel: string, Event: string, Wire: string): void => {
	const Map = Reshapers[Channel]?.[Event];

	const Out = (Bridge[Channel] ??= {});

	Out[Event] = Map ? { Channel: Wire, Map } : { Channel: Wire };
};

for (const [Channel, Events] of Object.entries(ChannelEventRows)) {
	for (const [Event, Row] of Object.entries(Events)) {
		AddRow(Channel, Event, Row.Channel);
	}
}

for (const [Channel, Events] of Object.entries(ExtraRows)) {
	for (const [Event, Wire] of Object.entries(Events)) {
		AddRow(Channel, Event, Wire);
	}
}

export const ChannelEventBridge: Record<
	string,
	Record<string, ChannelEventBridgeEntry>
> = Bridge;
