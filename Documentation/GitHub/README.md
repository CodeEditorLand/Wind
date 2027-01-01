# [`Wind`][Wind] 🍃 - Renderer-Side Electron → Tauri Compatibility Layer

[`Wind`][Wind] 🍃 is the renderer-side `Electron` → `Tauri` compatibility layer
of the [**Land**][Land] 🏞️ Code Editor. It supplies the surface the compiled
`VS Code` workbench assumes on `Electron` and translates it onto `Tauri`:
`window.vscode`, the `IMainProcessService` / `IChannel` bridge, route and tier
selection, the renderer transports, and the optional shim layer.

Refer to [Architecture.md][Architecture.md] for the layer diagram and module
map, and [DeepDive.md][DeepDive.md] for component-level detail.

---

## Table of Contents 📑

1. [Overview](#overview)
2. [Current Shape](#current-shape)
3. [Source Map](#source-map)
4. [Boundaries](#boundaries)
5. [Shim Compatibility](#shim-compatibility)
6. [Related Documentation](#related-documentation)

---

## Overview 📋

| Attribute      | Value                                                                                                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package        | `@codeeditorland/wind`                                                                                                                                           |
| Language       | `TypeScript`                                                                                                                                                     |
| Host           | `Tauri` v2 (`@tauri-apps/api` `invoke`, `emit`, `listen`); browser and `Node` hosts for `ServerWS`, `WebSocketDirect` and `VinegRPCWeb`                          |
| Wire           | `MountainIPCInvoke`, `MountainIPCReceiveMessage`, `MountainChannelFrame`, `Vine.RendererService`, `ServerWS`, [`Mist`][Mist] 🌫️ WebSocket, `sky://` Tauri events |
| Dependencies   | `@codeeditorland/common`, `@codeeditorland/rest`, `@tauri-apps/api`, `typescript`                                                                                |
| Consumed by    | [`Sky`][Sky] 🌌 via `@codeeditorland/wind`; [`Mountain`][Mountain] ⛰️ serves the routed channel prefixes and the `cocoon:request` relay                          |
| Route manifest | `Source/Configuration/Route.ts`, `Source/Configuration/RouteCatalog.ts` (`R1`-`R43`)                                                                             |
| Build scripts  | `Source/prepublishOnly.sh`, `Source/Run.sh`; `Maintain Build --Variant <name>` and `Maintain Build --Profile <name>`                                             |

---

## Current Shape 🧩

- **Preload and install.** `Source/Preload.ts` installs `window.vscode`
  (`context`, `ipcMessagePort`, `ipcRenderer`, `process`, `webFrame`,
  `webUtils`) only on a `Tauri` host (`window.__TAURI__` defined) and dispatches
  `land-preload-ready`. A non-`Tauri` host records a `preload-shim` skip
  diagnostic and installs nothing.
- **Single-flight installer.** `Source/Function/Install/Function/Install.ts` is
  the single-flight installer used by [`Sky`][Sky] 🌌's wrapper. It resolves
  `MountainGetWorkbenchConfiguration` through `ResolveConfiguration`, attaches
  `window.preloadGlobals` and `window.vscode`, and sets
  `window.__WIND_PRELOAD_READY__ = true`. When installation fails it falls back
  through `Source/Function/Install/Function/Fallback.ts`.
- **Route selection.** `ResolveRoute` reads the flat `Land*` manifest fields or
  maps the build environment into one `Route` record (`Shell`, `Workbench`,
  `ExtensionHost`, `Transport`, `Compile`, `Axes`, `Tiers`, `Digest`).
- `Source/Configuration/RouteCatalog.ts` maps `R1`-`R43`. `SelectTransport` and
  `RendererPlan` select `TauriMainProcessService`, `TauriChannelClient`,
  `gRPCChannelClient`, `ServerWebSocketClient` or a non-Wind renderer. They also
  expose the `Headless`, `Embedded`, `Remote`, `Offline`, `Windows`, `Workspace`
  and `Hosts` flags.
- **Channel bridge.** `TauriMainProcessService` implements `IMainProcessService`
  / `IChannel`. `ResolveRoute` maps a channel id to its wire prefix. `TierIPC`
  and per-subsystem `Tier*` values decide between [`Mountain`][Mountain] ⛰️,
  [`Cocoon`][Cocoon] 🦋 through `cocoon:request` (`Node` / `NodeDeferred`) and
  the `WebSocket` peer ([`Mist`][Mist] 🌫️).
- Every [`Mountain`][Mountain] ⛰️ request crosses the `MountainDispatch` seam
  (`MountainIPCInvoke` by default, `Vine.RendererService` for gRPC routes).
  `ChannelEventBridge` maps events to `sky://` wires, and `Correlation` mints
  correlation ids and sends `MountainIPCReceiveMessage` cancel envelopes.
- **Renderer transports.** `TauriChannelClient` speaks R5 `MountainChannelFrame`
  binary framing. Frames sent in one turn coalesce into one compact
  `{ batch: string }` invoke (base64 of length-prefixed concatenated frames; a
  single frame keeps `{ frame: number[] }`). Pending frames and in-flight
  invokes are bounded, with explicit backpressure refusal.
- `gRPCChannelClient` speaks `Vine.RendererService` (`NativeH2` / `ConnectWeb`,
  loopback endpoint, token, optional TLS) with a bounded `OpenStream` outbound
  queue and HTTP/2 drain backpressure.
- `ServerWebSocketClient` speaks `ServerWS` over the vanilla IPC net wire.
  `MistWebSocketTransport` speaks WebSocket RPC to [`Mist`][Mist] 🌫️ with a 5 s
  default / 15 s ceiling deadline, 100 ms to 5 s backoff and a 30 s dead
  threshold.
- **Workbench services.** `Source/FileSystem/` implements the Mountain-backed
  `FileSystemProvider` (`file:*` commands, `file:watch` / `file:unwatch`,
  `sky://vfs/fileChange`). `WorkbenchIntegration` exposes the provider on
  `window.__MOUNTAIN_FS_PROVIDER__` and the workspace on
  `window.__WORKSPACE_CONTEXT__`.
- `RendererRegistry` owns per-window and per-host renderer instances, and
  `OfflineCache` names the service-worker cache from `__INCREMENT__`.
- **Shim.** `SwallowMap` evaluates the generated `SwallowPolicy` rows of
  `Source/Transport/Generated/SurfaceDescriptor.ts` (the canonical
  SurfaceDescriptor projection from `Maintain Codegen Transport`:
  `Family = SwallowPolicy`, `Shape = Swallow`, `Member` is the pattern and
  `Guard` is `SWALLOW:<Owner>` or `DISCARD:<Owner>`).
- `RedirectBus` routes swallowed events. `ServiceRedirects` (generated
  `Common::Domain::WindBridge::Redirects` rows) and `QuickInputRedirect` answer
  the swallowed families. `IPCInterceptor`, `EventInterceptor`, `AsyncProxy` and
  `Gate` perform the interception.
- `NetworkProxy` is an inert module because [`Rest`][Rest] ⛱️ owns the telemetry
  endpoint rewrite and the `vscode-file://` polyfill. `TierShim` defaults to
  `None`.
- **Registry and export.** `Source/Registry/Tiles.ts` holds the generated bridge
  tile rows (`Native`, `Relay`, `Discard`, `Upstream`) projected from the common
  `WindBridge` schema into `Source/Registry/Tiles/Generated/WindTiles.ts`. The
  `Known` / `Handle` / `Evidence_Of` / `Evidence_Errors` / `Path_Errors`
  registry exposes them. `Source/Export.ts` exposes the export dialect and
  payload contracts scanned from source by [`Exchange`][Exchange] 🔁.
- **Build and telemetry.** `Source/prepublishOnly.sh` drives the three-stage
  `Rest Compile` build and `Source/Run.sh` wraps it for the development loop.
  [`Maintain`][Maintain] 💪🏻 owns the build, update and format CLI.
- Telemetry is `OTLP`-only and dev-opt-in. [`Wind`][Wind] 🍃 contributes
  renderer `performance.mark()` / `performance.measure()` families. Release
  builds ship with zero telemetry and span timestamps are Unix-epoch
  nanoseconds.

---

## Source Map 🗺️

| Path                                                                       | Role                                                                                                                                                             |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Source/Preload.ts`                                                        | Standalone `Tauri` preload: `window.vscode`, subscriptions, `ipcMessagePort.acquire` handshake, `land-preload-ready`, `preload-shim` skip diagnostic             |
| `Source/Function/Install/Function/Install.ts`                              | Single-flight installer: configuration, `window.preloadGlobals` / `window.vscode`, `window.__WIND_PRELOAD_READY__`, fallback                                     |
| `Source/Function/Install/Function/ResolveConfiguration.ts`                 | Served product document, host environment paths, zoom, `MountainGetWorkbenchConfiguration`, `?folder=` workspace, NLS and product identity                       |
| `Source/Function/Install/Function/CreateProcess.ts`                        | Sandbox `process` surface from host facts                                                                                                                        |
| `Source/Function/Install/Function/Fallback.ts`                             | A pre-existing bridge on `window` or a minimal rejecting `window.vscode` shim                                                                                    |
| `Source/Function/Install/Function/PathForFile.ts`                          | Drag-drop host paths and the `file://<name>` fallback                                                                                                            |
| `Source/Service/TauriMainProcessService.ts`                                | `IMainProcessService` / `IChannel` bridge barrel                                                                                                                 |
| `Source/Service/TauriMainProcessService/Service/TauriChannel.ts`           | Tier and dispatch handling for `channel.call` and `channel.listen`                                                                                               |
| `Source/Service/TauriMainProcessService/Dispatch/TauriMountainDispatch.ts` | Default `MountainDispatch`: `MountainIPCInvoke` through `RequestWithCorrelation`                                                                                 |
| `Source/Service/TauriMainProcessService/Tier/_ResolveTierForRoute.ts`      | Route prefix → tier capability resolution                                                                                                                        |
| `Source/Service/TauriChannelClient.ts`                                     | R5 `MountainChannelFrame` binary IPC renderer                                                                                                                    |
| `Source/Service/gRPCChannelClient.ts`                                      | `Vine.RendererService` gRPC renderer (`NativeH2` / `ConnectWeb`)                                                                                                 |
| `Source/Service/ServerWebSocketClient.ts`                                  | `ServerWS` renderer over the vanilla IPC net wire                                                                                                                |
| `Source/Service/MistWebSocketTransport.ts`                                 | [`Mist`][Mist] 🌫️ WebSocket RPC transport                                                                                                                          |
| `Source/Service/Correlation.ts`                                            | `correlationID` minting, cancel envelope, `CancelledError`                                                                                                       |
| `Source/Service/RendererRegistry.ts`                                       | Per-window and per-host renderer instances                                                                                                                       |
| `Source/Service/OfflineCache.ts`                                           | `__INCREMENT__` cache naming and service-worker registration                                                                                                     |
| `Source/Service/DisposableLeakTracker.ts`                                  | Dev-only `__TRACK_DISPOSABLES__` tracker                                                                                                                         |
| `Source/IPC/Channel.ts`                                                    | Generated channel registry                                                                                                                                       |
| `Source/IPC/Channel.Constants.ts`                                          | Generated compact startup projection (route prefixes and startup channels)                                                                                       |
| `Source/IPC/Channel.Table.ts`                                              | Generated lazy full channel row table (re-exported by `Channel.ts`)                                                                                              |
| `Source/IPC/ChannelRoute.ts`                                               | `ResolveRoute` channel id → wire prefix                                                                                                                          |
| `Source/IPC/ChannelRouteMap.ts`                                            | Generated aliases, predicate prefixes and `ChannelRouteTier`                                                                                                     |
| `Source/IPC/ChannelEvent.ts`                                               | Channel event → `sky://` wire plus payload `Map`                                                                                                                 |
| `Source/IPC/SkyEvent.ts`                                                   | Generated `sky://` event names                                                                                                                                   |
| `Source/IPC/Generated/ChannelEvent.ts`                                     | Generated channel-event bridge rows                                                                                                                              |
| `Source/IPC/FileSystemError.ts`                                            | File-system error classification into `FileSystemProviderError` tokens                                                                                           |
| `Source/Configuration/Route.ts`                                            | Single Route/Variant manifest reader and `Route` record                                                                                                          |
| `Source/Configuration/RouteCatalog.ts`                                     | `R1`-`R43` route catalog                                                                                                                                         |
| `Source/Configuration/Route/Plan/SelectTransport.ts`                       | Renderer transport selection per route                                                                                                                           |
| `Source/Configuration/Route/Resolve/ResolveRoute.ts`                       | Manifest/environment → `Route` record                                                                                                                            |
| `Source/Configuration/Route/Validate/ValidateRoute.ts`                     | Route invariants                                                                                                                                                 |
| `Source/Configuration/Defines.ts`                                          | Generated define table                                                                                                                                           |
| `Source/Shim/`                                                             | `AsyncProxy`, `EventInterceptor`, `Gate`, `IPCInterceptor`, `NetworkProxy`, `QuickInputRedirect`, `RedirectBus`, `ServiceRedirects`, `SwallowMap`, `Type`        |
| `Source/FileSystem/`                                                       | `FileSystemProvider`, `MountainCommands`, `URI`, `FileStat`, `FileSystemProviderError`                                                                           |
| `Source/Workbench/`                                                        | `WorkbenchIntegrationService` interface, implementation and types                                                                                                |
| `Source/Transport/Codec.ts`                                                | Proto3 wire codec and gRPC framing                                                                                                                               |
| `Source/Transport/MountainDispatch.ts`                                     | `MountainDispatch` request seam                                                                                                                                  |
| `Source/Registry/Tiles.ts`                                                 | Generated bridge tile rows and registry                                                                                                                          |
| `Source/Export.ts`                                                         | Export dialect and payload contracts                                                                                                                             |
| `Source/Types/`                                                            | Sandbox interfaces, IPC message types, tagged errors                                                                                                             |
| `Source/Utility/Tier.ts`                                                   | Generated tier defaults and reader                                                                                                                               |
| `Source/Service/Generated/IPCStat.ts`                                      | Generated `LocalFileSystemChannel` and `FileStat`                                                                                                                |
| `Source/prepublishOnly.sh`                                                 | [`Rest`][Rest] ⛱️ compile build entrypoint                                                                                                                       |
| `Source/Run.sh`                                                            | Dev-loop wrapper for `Source/prepublishOnly.sh`                                                                                                                  |
| `Test/`                                                                    | `vitest` suite (`RouteFamilies`, `Route`, `Shim`, `gRPCChannelClient`, `TauriChannelClient`, `ServerWebSocketClient`, `Preload`, `Install`, `Tiles`, `Boundary`) |
| `Model/Channels.md`                                                        | Generated channel and service inventory                                                                                                                          |
| `Model/Services.md`                                                        | Generated service inventory                                                                                                                                      |
| `vitest.config.ts`                                                         | Test defines (`__DEV__`, `__TRACK_DISPOSABLES__`, `__INCREMENT__`) and `Test/**/*.test.ts` inclusion                                                             |
| `tsconfig.check.json`                                                      | Type-check project for `pnpm run type-check`                                                                                                                     |
| `package.json`                                                             | `@codeeditorland/wind` exports, dependencies and scripts                                                                                                         |

---

## Boundaries 🧱

**[`Wind`][Wind] 🍃 owns** the renderer-side `Electron` → `Tauri` surface:
`window.vscode`, the `IMainProcessService` / `IChannel` bridge, the Route
manifest and `R1`-`R43` catalog, the renderer transports
(`TauriMainProcessService`, `TauriChannelClient`, `gRPCChannelClient`,
`ServerWebSocketClient`, `MistWebSocketTransport`), channel routing, tier
selection, stubs, correlation and cancellation, the shim layer, the file-system
provider, workbench integration, the renderer registry, offline cache naming,
the transport codec, the bridge tile registry and the export dialect.

**[`Wind`][Wind] 🍃 does not own**:

- **The compiled `VS Code` tree.** [`Rest`][Rest] ⛱️ owns it and its shell
  polyfills (`IPCRenderer`, `FileProtocol`, `Process`, telemetry).
  [`Wind`][Wind] 🍃 consumes `@codeeditorland/rest` and dynamically imports the
  vanilla `IPCClient` and `VSBuffer` for the R5 renderer.
- **The extension host.** [`Cocoon`][Cocoon] 🦋 hosts the vanilla `VS Code`
  extension host; [`Wind`][Wind] 🍃 reaches it through
  [`Mountain`][Mountain] ⛰️'s `cocoon:request` relay or the [`Mist`][Mist] 🌫️
  WebSocket.
- **The native backend and gRPC server.** [`Mountain`][Mountain] ⛰️ answers
  `MountainIPCInvoke` / `MountainChannelFrame` and hosts the [`Vine`][Vine] 🌿
  gRPC server; [`Vine`][Vine] 🌿 gRPC is loopback + token + optional TLS.
- **Channel ids, route aliases, event wires and tier capability rows.** These
  are generated from [`Common`][Common] 🧑🏻‍🏭; [`Wind`][Wind] 🍃 tracks the mirrors
  under `Source/`.
- **The workbench surface.** [`Sky`][Sky] 🌌 resolves its workbench surface
  locally; [`Wind`][Wind] 🍃 tracks no generated surface tree.
- **The build, update and format CLI.** [`Maintain`][Maintain] 💪🏻 owns it;
  [`Wind`][Wind] 🍃 keeps its own build/smoke scripts (`Source/Run.sh`,
  `Source/prepublishOnly.sh`).
- **Telemetry.** Telemetry is `OTLP`-only and dev-opt-in; the shared
  [.env.Land.Telemetry][.env.Land.Telemetry] configures `Pipe`, `Emit`,
  `Capture` and `Trace`, `Record` gates [`Mountain`][Mountain] ⛰️'s dev-log file
  sink, release builds ship with zero telemetry, and span timestamps are
  Unix-epoch nanoseconds.

Boundary is audited by `Boundary` (`MaintainBoundary` / `ElementBoundary` gates)
and by `Test/Boundary.test.ts`, `Test/Tiles.test.ts`.

---

## Shim Compatibility 🛡️

| 🟠 Low-Level Shim                                       | 🔵 Coverage Shim                                               |
| ------------------------------------------------------- | -------------------------------------------------------------- |
| Tier: `TierShim=Own` or `TierShim=Preempt`              | Tier: `TierShim=Proxy` or `TierShim=Replace`                   |
| `EventInterceptor` prototype hooks (`addEventListener`) | Service routing and audit through `SwallowMap` / `RedirectBus` |

> [`Wind`][Wind] 🍃 supports the Land deep-shim interception system. Gated
> behind `TierShim` (default: `None` - zero overhead). A `None` build folds
> `Gate.IsEnabled` to `false` and dead-code-eliminates the shim modules.

---

## Related Documentation 📖

- [Architecture.md][Architecture.md] - layer diagram, module map and build
  details
- [DeepDive.md][DeepDive.md] - component-level detail for preload, transport,
  routing, tiers and the shim
- [Wind README][Wind README] - root Element overview
- [Model/Channels][Model/Channels] - generated channel and service inventory
- [Model/Services][Model/Services] - generated service inventory
- [Polyfills][Polyfills] - `Source/Preload.ts` and
  `Source/Function/Install/Function/Install.ts` surface details
- [Sky][Sky Architecture] 🌌 - UI component layer ([`Wind`][Wind] 🍃 consumer)
- [Cocoon][Cocoon Architecture] 🦋 - vanilla `VS Code` extension host
  (single-process)
- [Mountain][Mountain Architecture] ⛰️ - backend (IPC target)
- [Rest][Rest Architecture] ⛱️ - compiled `VS Code` tree and bundler

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Wind) |
[Report an Issue](https://github.com/CodeEditorLand/Wind/issues)

---

## Reference Links 🔗

[Air]:
	https://github.com/CodeEditorLand/Air/blob/Current/Documentation/GitHub/README.md
[Cache]:
	https://github.com/CodeEditorLand/Cache/blob/Current/Documentation/GitHub/README.md
[Cocoon]:
	https://github.com/CodeEditorLand/Cocoon/blob/Current/Documentation/GitHub/README.md
[Common]:
	https://github.com/CodeEditorLand/Common/blob/Current/Documentation/GitHub/README.md
[Echo]:
	https://github.com/CodeEditorLand/Echo/blob/Current/Documentation/GitHub/README.md
[Editor]: https://github.com/DependencyCodeEditorLand/Editor
[Exchange]:
	https://github.com/CodeEditorLand/Exchange/blob/Current/Documentation/GitHub/README.md
[Grove]:
	https://github.com/CodeEditorLand/Grove/blob/Current/Documentation/GitHub/README.md
[Land]: https://github.com/CodeEditorLand/Land
[Maintain]:
	https://github.com/CodeEditorLand/Maintain/blob/Current/Documentation/GitHub/README.md
[Mist]:
	https://github.com/CodeEditorLand/Mist/blob/Current/Documentation/GitHub/README.md
[Mountain]:
	https://github.com/CodeEditorLand/Mountain/blob/Current/Documentation/GitHub/README.md
[Rest]:
	https://github.com/CodeEditorLand/Rest/blob/Current/Documentation/GitHub/README.md
[SideCar]:
	https://github.com/CodeEditorLand/SideCar/blob/Current/Documentation/GitHub/README.md
[Sky]:
	https://github.com/CodeEditorLand/Sky/blob/Current/Documentation/GitHub/README.md
[Vine]:
	https://github.com/CodeEditorLand/Vine/blob/Current/Documentation/GitHub/README.md
[Water]: https://github.com/CodeEditorLand/Water
[Wind]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Documentation/GitHub/README.md
[Worker]:
	https://github.com/CodeEditorLand/Worker/blob/Current/Documentation/GitHub/README.md
[Architecture.md]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Documentation/GitHub/Architecture.md
[DeepDive.md]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Documentation/GitHub/DeepDive.md
[.env.Land.Telemetry]:
	https://github.com/CodeEditorLand/Land/blob/Current/.env.Land.Telemetry
[Wind README]: https://github.com/CodeEditorLand/Wind/blob/Current/README.md
[Model/Channels]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Model/Channels.md
[Model/Services]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Model/Services.md
[Polyfills]:
	https://github.com/CodeEditorLand/Land/blob/Current/Documentation/GitHub/Polyfills.md
[Sky Architecture]:
	https://github.com/CodeEditorLand/Sky/blob/Current/Documentation/GitHub/Architecture.md
[Cocoon Architecture]:
	https://github.com/CodeEditorLand/Cocoon/blob/Current/Documentation/GitHub/Architecture.md
[Mountain Architecture]:
	https://github.com/CodeEditorLand/Mountain/blob/Current/Documentation/GitHub/Architecture.md
[Rest Architecture]:
	https://github.com/CodeEditorLand/Rest/blob/Current/Documentation/GitHub/Architecture.md
