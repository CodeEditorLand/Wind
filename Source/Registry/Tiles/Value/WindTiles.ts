/** All Wind bridge tile rows, one per surface. */

import type Tile from "../Type/Tile.js";

const Value: readonly Tile[] = [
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
			"Correlation.ts: RequestWithCorrelation mints correlationID and emits Cancel envelope on abort",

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
			"SwallowMap.ts: SwallowMap evaluates generated DispatchGraph swallow policy rows, default None",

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
];

export default Value;
