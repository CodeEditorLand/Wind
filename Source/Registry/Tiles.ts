/**
 * # Wind/Source/Registry/Tiles.ts: Wind bridge tile rows and registry.
 *
 * @module Registry/Tiles
 *
 * ## Contract
 *
 * - `Kind`: `"Native" | "Relay" | "Discard" | "Upstream"` (product intent; the
 *   classification owner is Water, this table is Wind's authored override
 *   until `ProductTile` rows exist).
 * - `Tile`: `{ ID, Surface, Method, Kind, Path, Evidence }`; `ID` is
 *   `WindBridge/<Module>/<Method>`, `Surface` is `WindBridge/<Module>`,
 *   `Path` is the Wind `Source/**` file that owns the surface, and `Evidence`
 *   is a non-empty witness (export symbol or documented contract).
 * - `WindTiles`: every Wind bridge surface, one row per surface, no
 *   duplicates: `Native` surfaces Wind synthesizes (preload globals, route
 *   table, tiers, stubs, correlation, shim, leak tracker, workbench
 *   integration, file-system provider, install pipeline), `Relay` surfaces
 *   Wind forwards to Mountain/Cocoon/Mist (`channel.call`, `channel.listen`,
 *   channel events, Mist WebSocket), `Discard` surfaces that are intentional
 *   no-ops (`registerChannel`), and `Upstream` surfaces that only carry VS
 *   Code-shaped types.
 * - Registry API (borrowed from the Mountain tile convention and Cocoon
 *   `Protocol/Tiles.ts`): `Known(Surface, Method) -> boolean`, `Handle(Surface,
 *   Method) -> Tile | undefined`, `Evidence_Of(Tile) -> string`,
 *   `Evidence_Errors() -> string[]` (rows with empty evidence) and
 *   `Path_Errors() -> string[]` (malformed/duplicate IDs or empty `Path`);
 *   both error lists are empty for a valid table.
 * - `MUST` keep `ID` unique and every `Path` an existing `Source/**` file;
 *   `Test/Tiles.test.ts` proves it.
 *
 * ## Limits
 *
 * - Does not enumerate the 592 generated shared surface rows; those are owned
 *   by the Water Emit tree (`Configuration/Generated/SurfaceTable.ts`) and
 *   gated by `Test/RouteState.test.ts`.
 * - `Kind` is product intent, not a Water classification; promotion to
 *   `ProductTile` is Water's `RouteState` decision.
 */

/** Product-intent classification kind. */
export type Kind = "Native" | "Relay" | "Discard" | "Upstream";

/** One Wind bridge tile row. */
export interface Tile {

	readonly ID: string;

	readonly Surface: string;

	readonly Method: string;

	readonly Kind: Kind;

	readonly Path: string;

	readonly Evidence: string;
}

/** All Wind bridge tile rows, one per surface. */
export const WindTiles: readonly Tile[] = [
	{

		Evidence: "Preload.ts: IsTauri guard and window.vscode install",

		ID: "WindBridge/Preload/window.vscode",

		Kind: "Native",

		Method: "window.vscode",

		Path: "Source/Preload.ts",

		Surface: "WindBridge/Preload",
	},

	{

		Evidence: "Preload.ts: ipcMessagePort.acquire handshake",

		ID: "WindBridge/Preload/ipcMessagePort.acquire",

		Kind: "Native",

		Method: "ipcMessagePort.acquire",

		Path: "Source/Preload.ts",

		Surface: "WindBridge/Preload",
	},

	{

		Evidence: "Preload.ts: land-preload-ready dispatch event",

		ID: "WindBridge/Preload/land-preload-ready",

		Kind: "Native",

		Method: "land-preload-ready",

		Path: "Source/Preload.ts",

		Surface: "WindBridge/Preload",
	},

	{

		Evidence:
			"TauriMainProcessService.ts: getChannel returns one cached IChannel per name",

		ID: "WindBridge/MainProcessService/getChannel",

		Kind: "Native",

		Method: "getChannel",

		Path: "Source/Service/TauriMainProcessService.ts",

		Surface: "WindBridge/MainProcessService",
	},

	{

		Evidence:
			"TauriMainProcessService.ts: registerChannel is an intentional no-op",

		ID: "WindBridge/MainProcessService/registerChannel",

		Kind: "Discard",

		Method: "registerChannel",

		Path: "Source/Service/TauriMainProcessService.ts",

		Surface: "WindBridge/MainProcessService",
	},

	{

		Evidence:
			"TauriMainProcessService.ts: dispose clears the channel cache",

		ID: "WindBridge/MainProcessService/dispose",

		Kind: "Native",

		Method: "dispose",

		Path: "Source/Service/TauriMainProcessService.ts",

		Surface: "WindBridge/MainProcessService",
	},

	{

		Evidence:
			"TauriMainProcessService.ts: TauriChannel.call dispatches stub-first, then by tier (MountainIPCInvoke / cocoon:request / Mist)",

		ID: "WindBridge/Channel/call",

		Kind: "Relay",

		Method: "call",

		Path: "Source/Service/TauriMainProcessService.ts",

		Surface: "WindBridge/Channel",
	},

	{

		Evidence:
			"TauriMainProcessService.ts: TauriChannel.listen maps subscriptions onto ChannelEventBridge sky:// events",

		ID: "WindBridge/Channel/listen",

		Kind: "Relay",

		Method: "listen",

		Path: "Source/Service/TauriMainProcessService.ts",

		Surface: "WindBridge/Channel",
	},

	{

		Evidence:
			"ChannelEvent.ts: ChannelEventBridge maps channel + event name to sky:// event",

		ID: "WindBridge/Channel/event",

		Kind: "Relay",

		Method: "event",

		Path: "Source/IPC/ChannelEvent.ts",

		Surface: "WindBridge/Channel",
	},

	{

		Evidence:
			"ChannelRoute.ts: ResolveRoute maps channel id to wire prefix, null on miss",

		ID: "WindBridge/Route/ResolveRoute",

		Kind: "Native",

		Method: "ResolveRoute",

		Path: "Source/IPC/ChannelRoute.ts",

		Surface: "WindBridge/Route",
	},

	{

		Evidence:
			"TauriMainProcessService.ts: TierIPC and Tier* read import.meta.env then globalThis.__LandTiers",

		ID: "WindBridge/Tier/TierIPC",

		Kind: "Native",

		Method: "TierIPC",

		Path: "Source/Service/TauriMainProcessService.ts",

		Surface: "WindBridge/Tier",
	},

	{

		Evidence:
			"ChannelStub.ts: StubChannels answers unimplemented channels with warn-once",

		ID: "WindBridge/Stub/StubChannels",

		Kind: "Native",

		Method: "StubChannels",

		Path: "Source/IPC/ChannelStub.ts",

		Surface: "WindBridge/Stub",
	},

	{

		Evidence:
			"Correlation.ts: RequestWithCorrelation mints correlationId and emits Cancel envelope on abort",

		ID: "WindBridge/Correlation/RequestWithCorrelation",

		Kind: "Native",

		Method: "RequestWithCorrelation",

		Path: "Source/Service/Correlation.ts",

		Surface: "WindBridge/Correlation",
	},

	{

		Evidence:
			"MistWebSocketTransport.ts: Initialize/IsAvailable direct Sky-Cocoon WebSocket transport",

		ID: "WindBridge/Mist/WebSocket",

		Kind: "Relay",

		Method: "WebSocket",

		Path: "Source/Service/MistWebSocketTransport.ts",

		Surface: "WindBridge/Mist",
	},

	{

		Evidence:
			"SwallowMap.ts: SwallowMap evaluates generated swallow rules, default None",

		ID: "WindBridge/Shim/SwallowMap",

		Kind: "Native",

		Method: "SwallowMap",

		Path: "Source/Shim/SwallowMap.ts",

		Surface: "WindBridge/Shim",
	},

	{

		Evidence:
			"RedirectBus.ts: RedirectBus routes swallowed events to the owning service",

		ID: "WindBridge/Shim/RedirectBus",

		Kind: "Native",

		Method: "RedirectBus",

		Path: "Source/Shim/RedirectBus.ts",

		Surface: "WindBridge/Shim",
	},

	{

		Evidence:
			"FileSystemProviderImplementation.ts: buildFileSystemService provider instance",

		ID: "WindBridge/FileSystem/FileSystemProvider",

		Kind: "Native",

		Method: "FileSystemProvider",

		Path: "Source/FileSystem/Implementation/FileSystemProviderImplementation.ts",

		Surface: "WindBridge/FileSystem",
	},

	{

		Evidence:
			"Install.ts: Install resolves configuration, installs globals, falls back on error",

		ID: "WindBridge/Install/Install",

		Kind: "Native",

		Method: "Install",

		Path: "Source/Function/Install/Function/Install.ts",

		Surface: "WindBridge/Install",
	},

	{

		Evidence:
			"WorkbenchIntegrationImplementation.ts: WorkbenchIntegration service instance",

		ID: "WindBridge/Workbench/WorkbenchIntegrationService",

		Kind: "Native",

		Method: "WorkbenchIntegrationService",

		Path: "Source/Workbench/Implementation/WorkbenchIntegrationImplementation.ts",

		Surface: "WindBridge/Workbench",
	},

	{

		Evidence:
			"DisposableLeakTracker.ts: dev-only tracker behind __TRACK_DISPOSABLES__",

		ID: "WindBridge/Diagnostics/DisposableLeakTracker",

		Kind: "Native",

		Method: "DisposableLeakTracker",

		Path: "Source/Service/DisposableLeakTracker.ts",

		Surface: "WindBridge/Diagnostics",
	},

	{

		Evidence:
			"Configuration/Generated/SurfaceTable.ts: 592-row shared surface tree emitted by Water Emit::Wind",

		ID: "WindBridge/Generated/SurfaceTree",

		Kind: "Native",

		Method: "SurfaceTree",

		Path: "Configuration/Generated/SurfaceTable.ts",

		Surface: "WindBridge/Generated",
	},
];

const ByKey: ReadonlyMap<string, Tile> = new Map(
	WindTiles.map((Tile) => [`${Tile.Surface}/${Tile.Method}`, Tile]),
);

/** Whether a `Surface` + `Method` pair has a Wind tile row. */
export function Known(Surface: string, Method: string): boolean {

	return ByKey.has(`${Surface}/${Method}`);
}

/** Returns the tile row for a `Surface` + `Method` pair, or `undefined`. */
export function Handle(
	Surface: string,

	Method: string,
): Tile | undefined {

	return ByKey.get(`${Surface}/${Method}`);
}

/** Returns the evidence witness of one tile row. */
export function Evidence_Of(Tile: Tile): string {

	return Tile.Evidence;
}

/** Returns every tile ID whose evidence is empty (must be empty). */
export function Evidence_Errors(): string[] {

	return WindTiles.filter((Tile) => Tile.Evidence.trim().length === 0).map(
		(Tile) => Tile.ID,
	);
}

/** Returns every malformed or duplicate tile ID or empty path (must be empty). */
export function Path_Errors(): string[] {

	const Errors: string[] = [];

	const Seen = new Set<string>();

	for (const Tile of WindTiles) {
		const Expected = `${Tile.Surface}/${Tile.Method}`;

		if (Tile.ID !== Expected) {
			Errors.push(`${Tile.ID}!=${Expected}`);
		}

		if (Seen.has(Tile.ID)) {
			Errors.push(`duplicate:${Tile.ID}`);
		}

		if (Tile.Path.trim().length === 0) {
			Errors.push(`path:${Tile.ID}`);
		}

		Seen.add(Tile.ID);
	}

	return Errors;
}
