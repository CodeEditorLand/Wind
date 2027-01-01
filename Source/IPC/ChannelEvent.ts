/**
 * # Wind/Source/IPC/ChannelEvent.ts: maps channel events to `sky://` Tauri event wires and payload reshapers.
 *
 * @module Wind/IPC/ChannelEvent
 *
 * ## Contract
 *
 * - `ChannelEventBridge` maps a channel name to its event methods, each holding a `sky://` wire name and an optional `Map(Payload, Argument?) -> unknown`.
 * - The channel → event → wire rows come from `Generated/ChannelEvent.ts` (`ChannelEventRows`), derived by `Maintain Codegen Sync` from `SkyEvent.rs`, `Channel.rs`, the Route aliases/predicates and the Mountain `sky://` emit sites; every emitted event, including `extensions.onDidInstallExtensions`/`onInstallExtension`/`onUninstallExtension`, `file.fileChange`, `localPty.onDidChangeProperty` and `storage.onDidChangeStorage`, is generated from the authored semantic bindings in `CodegenSync::Sync::Registry::ChannelEvent::Bindings` (no hand-maintained rows here). Every generated wire is validated at module load against the generated canonical SurfaceDescriptor Notice rows (`Transport/Generated/SurfaceDescriptor.ts`, `Family = SkyEvent`, `Shape = SkyEvent`, `Member` = wire): a wire with no SkyEvent descriptor row fails instead of subscribing to nothing.
 * - Only payload reshapers are authored here (`Reshapers`): `localPty` maps Mountain payloads to VS Code shapes: `onProcessData` maps `{ id, data }` to `{ id, event: data ?? "" }`, `onProcessExit` maps `{ id, code }` to `{ id, event: code ?? 0 }`, `onProcessReady` maps `{ id, pid, cwd? }` to `{ id, event: { cwd: cwd ?? "", pid: pid ?? 0, windowsPty: undefined } }`, and `onDidChangeProperty` maps `{ id, property, value }` to `{ id, property: { type, value } }`.
 * - `localFilesystem.fileChange`/`file.fileChange` maps `sky://vfs/fileChange` to VS Code's `IFileChange[]`: `{ kind, path }` becomes `[{ resource: { scheme: "file", path }, type }]` (`change`/`updated`=0, `create`/`created`/`added`=1, `delete`/`deleted`=2), and a payload that already carries a `changes` array is passed through.
 * - When `listen(event, argument)` supplies a watcher filter (a sessionId, a handle, or `{ handle }`/`{ sessionId }`), file-change payloads are filtered: a payload `sessionId` must equal the token, a payload `handle` must equal the token or start with `<token>:`; payloads without either field pass through. Mountain's session-scoped `file:watch` handles are `<sessionId>:<requestId>`.
 * - `storage.onDidChangeStorage` passes `{ changed, deleted }` arrays through unchanged, and maps Mountain's key-level `{ scope, key, deleted, value }` to `{ changed: [[key, value]], deleted: [] }` for updates and `{ changed: [], deleted: [key] }` for deletions; a key-level update without a `value` field is dropped (`undefined`).
 * - `extensions` install/uninstall events reshape `{ identifier, location, version }` to VS Code's install/uninstall event shapes: `onDidInstallExtensions` keeps Mountain's `local` envelope (the workbench adds the extension from it) and every install/uninstall event carries `profileLocation` - Mountain's echoed URI components when present, else the default profile's `extensions.json` URI derived by the generated `DefaultProfileExtensionsURIOf` from the active `LandEnvironmentDescriptor` (`preloadGlobals.configuration` paths) or the generated degraded descriptor (an `undefined` `profileLocation` makes the profile-aware channel client drop the event).
 * - Each `Map` returns `undefined` when the payload lacks the fields its target shape needs.
 *
 * ## Limits
 *
 * - Without an entry the subscription has no wire and never fires; no channel server exists, so Tauri `app.emit` events are the only substrate.
 * - Shared by `Service/TauriMainProcessService.ts` and Rest's `Rewrite/Polyfill/IPCRenderer.ts` so both see the same table.
 * - The watcher filter needs the subscriber's `listen` argument to be forwarded to `Map`; `TauriChannel.listen` and Rest's binary-IPC bridge both do so.
 */

import {
	CreateDegradedEnvironmentDescriptor,
	DefaultProfileExtensionsURIOf,
	type LandEnvironmentDescriptor,
} from "@codeeditorland/common/Generated/EnvironmentDescriptor.js";
import { ProductDataFolderName } from "@codeeditorland/common/Generated/ProductIdentity/Constants.js";

import { SurfaceDescriptorRows } from "../Transport/Generated/SurfaceDescriptor.js";
import { ChannelEventRows } from "./Generated/ChannelEvent.js";

/** One channel event and the Tauri event wire that feeds it. */
type ChannelEventBridgeEntry = {
	/** `sky://` wire name emitted by Mountain. */
	Channel: string;

	/** Optional payload reshaper from the Tauri payload to the renderer service shape. */
	Map?: (Payload: unknown, Argument?: unknown) => unknown;
};

/** Extract the watcher filter token from a channel `listen` argument. */
function WatchFilterToken(Argument: unknown): string | undefined {
	if (typeof Argument === "string" && Argument) return Argument;

	if (typeof Argument === "number") return String(Argument);

	if (Array.isArray(Argument)) {
		return WatchFilterToken(Argument[0]);
	}

	if (Argument && typeof Argument === "object") {
		const Obj = Argument as { handle?: unknown; sessionId?: unknown };

		if (typeof Obj.handle === "string" && Obj.handle) return Obj.handle;

		if (typeof Obj.handle === "number") return String(Obj.handle);

		if (typeof Obj.sessionId === "string" && Obj.sessionId)
			return Obj.sessionId;
	}

	return undefined;
}

/** Whether a file-change payload belongs to the watcher/session `Argument` names. */
function MatchesWatchFilter(
	Payload: { handle?: unknown; sessionId?: unknown },

	Argument: unknown,
): boolean {
	const Token = WatchFilterToken(Argument);

	if (!Token) return true;

	if (
		typeof Payload.sessionId === "string" ||
		typeof Payload.sessionId === "number"
	) {
		return String(Payload.sessionId) === Token;
	}

	const Handle =
		typeof Payload.handle === "string"
			? Payload.handle
			: typeof Payload.handle === "number"
				? String(Payload.handle)
				: undefined;

	if (Handle === undefined) return true;

	return Handle === Token || Handle.startsWith(`${Token}:`);
}

/** Map a `sky://vfs/fileChange` payload to VS Code's `IFileChange[]`. */
function MapFileChanges(Payload: unknown, Argument?: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as {
		changes?: unknown;

		handle?: unknown;

		kind?: unknown;

		path?: unknown;

		sessionId?: unknown;
	};

	if (!MatchesWatchFilter(Obj, Argument)) return undefined;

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

	const Obj = Payload as {
		id?: unknown;

		property?: unknown;

		value?: unknown;
	};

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
		return {
			id: Obj.id,

			property: { type: Obj.property, value: Obj.value },
		};
	}

	return undefined;
}

/** Map `sky://storage/changed` to VS Code's `ISerializableItemsChangeEvent`. */
function MapStorageChange(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as {
		changed?: unknown;

		deleted?: unknown;

		key?: unknown;

		value?: unknown;
	};

	// Already in the workbench shape (e.g. forwarded `storage:onDidChangeItems`
	// arguments).
	if (Array.isArray(Obj.changed) || Array.isArray(Obj.deleted))
		return Payload;

	// Mountain's `StorageProvider` emits one key per event:
	// `{ scope, key, deleted, value }`.
	if (typeof Obj.key === "string") {
		if (Obj.deleted === true) {
			return { changed: [], deleted: [Obj.key] };
		}

		if (Object.prototype.hasOwnProperty.call(Obj, "value")) {
			return { changed: [[Obj.key, Obj.value]], deleted: [] };
		}

		// Older Mountain payloads carry no value; dropping beats fabricating one.
		return undefined;
	}

	return undefined;
}

/** Normalize an extension identifier (`string` or `{ id }`) to `{ id }`. */
function ExtensionIdentifier(Value: unknown): { id: string } | undefined {
	if (typeof Value === "string" && Value) return { id: Value };

	if (Value && typeof Value === "object") {
		const ID = (Value as { id?: unknown }).id;

		if (typeof ID === "string" && ID) return { id: ID };
	}

	return undefined;
}

/** Degraded descriptor used when no active Wind preload configuration is observable. */
const DegradedDescriptor = CreateDegradedEnvironmentDescriptor(
	ProductDataFolderName,
);

/**
 * The host descriptor the active Wind preload resolved
 * (`preloadGlobals.configuration`, installed by `Install`), or the generated
 * degraded descriptor when this bridge runs without Wind's preload (Rest's
 * polyfill in a browser host).
 */
function ActiveEnvironmentDescriptor(): LandEnvironmentDescriptor {
	const Scope = globalThis as {
		preloadGlobals?: { configuration?: Record<string, unknown> };

		window?: {
			preloadGlobals?: { configuration?: Record<string, unknown> };
		};
	};

	const Configuration =
		Scope.preloadGlobals?.configuration ??
		Scope.window?.preloadGlobals?.configuration;

	if (Configuration && typeof Configuration === "object") {
		const UserDataDir = Configuration["userDataDir"];

		const ExtensionsPath = Configuration["extensionsPath"];

		if (
			typeof UserDataDir === "string" &&
			typeof ExtensionsPath === "string"
		) {
			return {
				...DegradedDescriptor,

				extensionsPath: ExtensionsPath,

				userDataDir: UserDataDir,
			};
		}
	}

	return DegradedDescriptor;
}

/**
 * The `profileLocation` a channel event should carry as URI components:
 * Mountain's echoed `profileLocation` when present, else the default profile's
 * `extensions.json` derived from the active descriptor paths (the same
 * generated `DefaultProfileExtensionsURIOf` projection `ResolveConfiguration`
 * uses for the default profile's `extensionsResource`). `undefined` would make
 * the profile-aware channel client drop the event before
 * `ExtensionsWorkbenchService` ever sees it.
 */
function ProfileLocationOf(Obj: { profileLocation?: unknown }): unknown {
	const Location = Obj.profileLocation;

	if (Location && typeof Location === "object") return Location;

	const Descriptor = ActiveEnvironmentDescriptor();

	return DefaultProfileExtensionsURIOf(
		Descriptor.extensionsPath || `${Descriptor.userDataDir}/extensions`,
	);
}

/** Map `sky://extensions/installed` to `InstallExtensionEvent`. */
function MapInstallExtensionEvent(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as {
		identifier?: unknown;

		location?: unknown;

		profileLocation?: unknown;

		version?: unknown;
	};

	const Identifier = ExtensionIdentifier(Obj.identifier);

	if (!Identifier) return undefined;

	return {
		identifier: Identifier,

		profileLocation: ProfileLocationOf(Obj),

		source: typeof Obj.location === "string" ? Obj.location : undefined,

		version: typeof Obj.version === "string" ? Obj.version : undefined,
	};
}

/**
 * Map `sky://extensions/installed` to `readonly InstallExtensionResult[]`.
 *
 * The result MUST carry `local` (the full `ILocalExtension` envelope Mountain
 * installed): `ExtensionsWorkbenchService.onDidInstallExtensions` adds the
 * extension to `installed` only from `event.local`, and its
 * `waitAndGetInstalledExtension` waits for that entry. `profileLocation` MUST
 * be the URI components of the current profile's `extensions.json`, otherwise
 * `ProfileAwareExtensionManagementChannelClient.filterEvent` drops the event
 * and the Extensions view stays empty after a successful install.
 */
function MapInstallExtensionsEvent(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as {
		identifier?: unknown;

		local?: unknown;

		profileLocation?: unknown;

		version?: unknown;
	};

	const Identifier = ExtensionIdentifier(Obj.identifier);

	if (!Identifier) return undefined;

	const Result: Record<string, unknown> = {
		identifier: Identifier,

		// InstallOperation.Install (VS Code's enum: None=1, Install=2).
		operation: 2,

		profileLocation: ProfileLocationOf(Obj),
	};

	if (Obj["local"] && typeof Obj["local"] === "object")
		Result["local"] = Obj["local"];

	if (typeof Obj["version"] === "string") Result["version"] = Obj["version"];

	return [Result];
}

/** Map `sky://extensions/uninstalled` to `UninstallExtensionEvent` / `DidUninstallExtensionEvent`. */
function MapUninstallExtensionEvent(Payload: unknown): unknown {
	if (!Payload || typeof Payload !== "object") return undefined;

	const Obj = Payload as { identifier?: unknown; profileLocation?: unknown };

	const Identifier = ExtensionIdentifier(Obj.identifier);

	if (!Identifier) return undefined;

	return {
		identifier: Identifier,

		profileLocation: ProfileLocationOf(Obj),
	};
}

/** Authored payload reshapers keyed by channel → event method. */
const Reshapers: Record<
	string,
	Record<string, (Payload: unknown, Argument?: unknown) => unknown>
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
			const Obj = P as
				{ id?: number; pid?: number; cwd?: unknown } | undefined;

			if (!Obj || typeof Obj.id !== "number") return undefined;

			return {
				event: {
					cwd: typeof Obj.cwd === "string" ? Obj.cwd : "",

					pid: Obj.pid ?? 0,

					windowsPty: undefined,
				},

				id: Obj.id,
			};
		},

		// VS Code's `IPtyService.onProcessReplay` expects
		// `{ id, event: IPtyHostProcessReplayEvent }`. Mountain emits that
		// shape directly from `localPty:start`; drop malformed payloads rather
		// than feeding xterm an undefined event.
		onProcessReplay: (P) => {
			const Obj = P as
				| {
						id?: number;

						event?: {
							events?: unknown;

							commands?: unknown;
						};
				  }
				| undefined;

			if (
				!Obj ||
				typeof Obj.id !== "number" ||
				!Obj.event ||
				!Array.isArray(Obj.event.events)
			) {
				return undefined;
			}

			return { event: Obj.event, id: Obj.id };
		},
	},

	storage: {
		onDidChangeStorage: MapStorageChange,
	},
};

/** Channel name → event name → wire, joined from the generated rows and authored reshapers. */
const Bridge: Record<string, Record<string, ChannelEventBridgeEntry>> = {};

/** Insert one channel-event row, attaching its authored reshaper when present. */
const AddRow = (Channel: string, Event: string, Wire: string): void => {
	const Map = Reshapers[Channel]?.[Event];

	(Bridge[Channel] ??= {})[Event] = Map
		? { Channel: Wire, Map }
		: { Channel: Wire };
};

// The dispatch graph is the one generated route table: every channel-event
// wire must resolve to a SkyEvent row before the bridge is built.
const SkyEventWires = new Set(
	SurfaceDescriptorRows.filter(
		(Row) =>
			Row.Body.Family === "SkyEvent" && Row.Body.Shape === "SkyEvent",
	).map((Row) => Row.Body.Member),
);

for (const Events of Object.values(ChannelEventRows)) {
	for (const Row of Object.values(Events)) {
		if (!SkyEventWires.has(Row.Channel)) {
			throw new Error(
				`ChannelEvent bridge wire ${Row.Channel} has no SkyEvent dispatch row`,
			);
		}
	}
}

for (const [Channel, Events] of Object.entries(ChannelEventRows)) {
	for (const [Event, Row] of Object.entries(Events)) {
		AddRow(Channel, Event, Row.Channel);
	}
}

const Value: Record<string, Record<string, ChannelEventBridgeEntry>> = Bridge;

export default Value;
