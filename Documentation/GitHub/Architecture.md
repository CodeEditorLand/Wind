# [**Wind**][Wind] 🍃 Architecture

[`Wind`][Wind] 🍃 is the renderer-side `Electron` → `Tauri` compatibility layer
of the [**Land**][Land] 🏞️ Code Editor. It supplies the surface the compiled
`VS Code` workbench assumes it is running against, and translates that surface
onto `Tauri`:

- [`Wind`][Wind] 🍃 makes the workbench believe it runs on `Electron`'s
  `IMainProcessService`.
- `Source/Preload.ts` installs `window.vscode` (`context`, `ipcMessagePort`,
  `ipcRenderer`, `process`, `webFrame`, `webUtils`) only when the host is
  `Tauri` (`window.__TAURI__` defined); on any other host it records a
  `preload-shim` skip diagnostic and installs nothing.
- It routes channel ids to [`Mountain`][Mountain] ⛰️, [`Cocoon`][Cocoon] 🦋
  (through [`Mountain`][Mountain] ⛰️'s `cocoon:request` relay) or a `WebSocket`
  peer ([`Mist`][Mist] 🌫️).
- It selects one renderer transport per route. `TauriMainProcessService` answers
  `TauriIPC` or `TauriChannel` with the [`Sky`][Sky] 🌌 workbench, or
  `TauriEvents`. `TauriChannelClient` answers vanilla workbench routes,
  `gRPCChannelClient` answers `VinegRPC` and `VinegRPCWeb`, and
  `ServerWebSocketClient` answers `ServerWS`. `MistWebSocketTransport` answers
  the `WebSocket` tier.
- It reads the single Route/Variant manifest through
  `Source/Configuration/Route.ts` and `Source/Configuration/RouteCatalog.ts`
  (`R1`-`R43`).

---

## Table of Contents 📑

1. [Overview](#overview)
2. [System Architecture](#system-architecture)
3. [Preload Surface](#preload-surface)
4. [Main Process Service](#main-process-service)
5. [Channel Routing](#channel-routing)
6. [Route Catalog](#route-catalog)
7. [Shim Layer](#shim-layer)
8. [Build and Telemetry](#build-and-telemetry)
9. [Related Documentation](#related-documentation)

---

## Overview 📋

| Attribute         | Value                                                                                                                                                                                                                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language          | `TypeScript`                                                                                                                                                                                                                                                                                                                                        |
| Host              | `Tauri` v2 (`@tauri-apps/api` `invoke`, `emit`, `listen`); browser and `Node` hosts for `ServerWS`, `WebSocketDirect` and `VinegRPCWeb`                                                                                                                                                                                                             |
| Wire              | `MountainIPCInvoke`, `MountainIPCReceiveMessage`, `MountainChannelFrame`, `Vine.RendererService`, `ServerWS`, [`Mist`][Mist] 🌫️ WebSocket, `sky://` Tauri events                                                                                                                                                                                    |
| Dependencies      | `@codeeditorland/common`, `@codeeditorland/rest`, `@tauri-apps/api`, `typescript`                                                                                                                                                                                                                                                                   |
| Consumed by       | [`Sky`][Sky] 🌌 via `@codeeditorland/wind`; [`Mountain`][Mountain] ⛰️ serves the routed channel prefixes and the `cocoon:request` relay                                                                                                                                                                                                             |
| Route manifest    | `Source/Configuration/Route.ts`, `Source/Configuration/RouteCatalog.ts` (`R1`-`R43`)                                                                                                                                                                                                                                                                |
| Generated mirrors | `Source/IPC/Channel.ts`, `Source/IPC/Channel.Constants.ts`, `Source/IPC/Channel.Table.ts`, `Source/IPC/ChannelRouteMap.ts`, `Source/IPC/SkyEvent.ts`, `Source/IPC/Generated/ChannelEvent.ts`, `Source/Configuration/Defines.ts`, `Source/Utility/Tier.ts`, `Source/Service/Generated/IPCStat.ts`, `Source/Transport/Generated/SurfaceDescriptor.ts` |

---

## System Architecture 🏗️

```mermaid
graph TB
    subgraph RENDERER["Renderer - Sky / vanilla workbench page"]
        WORKBENCH["Compiled VS Code workbench"]
        PRELOAD["Preload.ts / Install - window.vscode"]
        PLAN["Route.ts / RouteCatalog.ts - ResolveRoute / RendererPlan"]
        SERVICE["TauriMainProcessService - IMainProcessService / IChannel"]
        CHANNEL["TauriChannelClient - R5 binary framing"]
        gRPC["gRPCChannelClient - Vine.RendererService"]
        SERVERWS["ServerWebSocketClient - ServerWS"]
        ROUTE["ChannelRoute - ResolveRoute"]
        TIER["Tier - Mountain / Node / NodeDeferred / WebSocket"]
        EVENT["ChannelEventBridge - sky:// events"]
        SHIM["Shim - SwallowMap / RedirectBus / Interceptors"]
        DISPATCH["MountainDispatch - Tauri invoke or gRPC"]
    end

    subgraph HOST["Host wire"]
        INVOKE["invoke MountainIPCInvoke / MountainIPCReceiveMessage"]
        EMIT["emit sky://... / cocoon:extensionHostReply"]
        FRAME["invoke MountainChannelFrame"]
        DEVLOG["RenderDevLog sink"]
    end

    subgraph TIERS["Tiers"]
        MOUNTAIN["Mountain - Rust main process"]
        COCOON["Cocoon - extension host via cocoon:request"]
        MIST["Mist - WebSocket peer"]
        VINE["Vine - gRPC server, loopback + token + optional TLS"]
        NODESERVER["Node server - ServerWS"]
    end

    WORKBENCH --> PRELOAD
    PRELOAD --> PLAN
    PLAN --> SERVICE
    PLAN --> CHANNEL
    PLAN --> gRPC
    PLAN --> SERVERWS
    SERVICE --> SHIM
    SHIM --> ROUTE
    ROUTE --> TIER
    TIER --> DISPATCH
    DISPATCH --> INVOKE
    INVOKE --> MOUNTAIN
    INVOKE --> COCOON
    SERVICE --> MIST
    CHANNEL --> FRAME
    FRAME --> MOUNTAIN
    gRPC --> VINE
    SERVERWS --> NODESERVER
    MOUNTAIN --> EMIT
    EMIT --> EVENT
    EVENT --> WORKBENCH
    SERVICE --> DEVLOG

    classDef renderer fill:#e0f0ff,stroke:#2471a3,stroke-width:1px,color:#001030;
    classDef host fill:#fff3c0,stroke:#f39c12,stroke-width:1px,color:#5a3e00;
    classDef tier fill:#d4f5d4,stroke:#27ae60,stroke-width:1px,color:#0a3a0a;
    classDef shim fill:#f0d0ff,stroke:#9b59b6,stroke-width:1px,color:#2c0050;
```

**Connection paths:**

| Path                                  | Protocol / Mechanism                                     | Use Case                                                    |
| ------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------- |
| Workbench → `Preload`                 | `window.vscode` + `land-preload-ready`                   | Expose the preload globals before the workbench boots       |
| `Preload` → [`Mountain`][Mountain] ⛰️ | Tauri `invoke("MountainIPCInvoke")`                      | Channel calls, configuration fetch                          |
| [`Mountain`][Mountain] ⛰️ → Workbench | Tauri `emit("sky://...")` + `ChannelEventBridge`         | Configuration, extensions, debug and decoration events      |
| Service → [`Cocoon`][Cocoon] 🦋       | `cocoon:request` relay (`Node` / `NodeDeferred` tiers)   | Extension-host namespaces and workspace state               |
| Service → [`Mist`][Mist] 🌫️           | `MistWebSocketTransport` WebSocket                       | `WebSocket` tier calls to the [`Mist`][Mist] peer           |
| Service → [`Vine`][Vine] 🌿           | `gRPCChannelClient` (`Vine.RendererService`)             | `VinegRPC` and `VinegRPCWeb` renderer routes                |
| Workbench → [`Mountain`][Mountain] ⛰️ | `TauriChannelClient` (`MountainChannelFrame`)            | R5 vanilla workbench IPC binary framing                     |
| Workbench → `Node` server             | `ServerWebSocketClient` (`ServerWS`)                     | `ServerWS` routes where the vanilla workbench owns the wire |
| Service → `RenderDevLog`              | Tauri `invoke("RenderDevLog")`, 20 entries per 100 ms    | Dev-log sink for channel and preload diagnostics            |
| Service → `Cancel`                    | `invoke("MountainIPCReceiveMessage")` + `Kind: "Cancel"` | Cancel an in-flight request by `correlationID`              |

### Module Map 🗺️

| Path                                                                       | Purpose                                                                                                                                                          |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Source/Preload.ts`                                                        | `window.vscode` surface, subscription registry, `ipcMessagePort.acquire` handshake, `land-preload-ready`, `preload-shim` skip diagnostic                         |
| `Source/Function/Install/Function/Install.ts`                              | Single-flight installer: resolves configuration, installs `window.preloadGlobals` and `window.vscode`, sets `window.__WIND_PRELOAD_READY__`, falls back on error |
| `Source/Function/Install/Function/ResolveConfiguration.ts`                 | Served product document, host environment paths, zoom, `MountainGetWorkbenchConfiguration`, `?folder=` workspace, NLS and product identity                       |
| `Source/Function/Install/Function/CreateProcess.ts`                        | Sandbox `process` surface from host facts                                                                                                                        |
| `Source/Function/Install/Function/Fallback.ts`                             | A pre-existing bridge on `window` or a minimal rejecting `window.vscode` shim                                                                                    |
| `Source/Function/Install/Function/PathForFile.ts`                          | Drag-drop host paths and the `file://<name>` fallback                                                                                                            |
| `Source/Function/MessagePort/AcquireExtensionHostPort.ts`                  | Extension-host `MessagePort` handshake driven through [`Mountain`][Mountain] ⛰️ (`cocoon:extensionHostMessage`)                                                  |
| `Source/Service/TauriMainProcessService.ts`                                | `IMainProcessService` / `IChannel` bridge barrel                                                                                                                 |
| `Source/Service/TauriMainProcessService/Service/TauriChannel.ts`           | Tier and dispatch handling for `channel.call` and `channel.listen`                                                                                               |
| `Source/Service/TauriMainProcessService/Dispatch/TauriMountainDispatch.ts` | Default `MountainDispatch`: `MountainIPCInvoke` through `RequestWithCorrelation`                                                                                 |
| `Source/Service/TauriMainProcessService/Tier/_ResolveTierForRoute.ts`      | Route prefix → tier capability resolution                                                                                                                        |
| `Source/Service/TauriChannelClient.ts`                                     | R5 `MountainChannelFrame` binary IPC renderer                                                                                                                    |
| `Source/Service/gRPCChannelClient.ts`                                      | `Vine.RendererService` gRPC renderer (`NativeH2` / `ConnectWeb`)                                                                                                 |
| `Source/Service/ServerWebSocketClient.ts`                                  | `ServerWS` renderer over the vanilla IPC net wire                                                                                                                |
| `Source/Service/MistWebSocketTransport.ts`                                 | [`Mist`][Mist] 🌫️ WebSocket RPC transport                                                                                                                        |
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

---

## Preload Surface 🔌

`Source/Preload.ts` runs before the workbench bundle loads and builds
`window.vscode` from `context`, `ipcMessagePort`, `ipcRenderer`, `process`,
`webFrame` and `webUtils`. It installs the object only under `IsTauri`
(`window.__TAURI__` defined); a non-`Tauri` host records a `preload-shim` skip
diagnostic and installs nothing.

- Subscriptions are tracked in a `Set` keyed by identity (not by channel), so
  `once()` disposes before the listener runs.
- A disposal requested before `listen` resolves is honoured when it does.
- `ipcMessagePort.acquire` creates a `MessageChannel` and posts `port2` under
  the nonce. It drives the Ready (byte 2) / Initialized (byte 1) handshake, and
  forwards init data and extension-host RPC to [`Mountain`][Mountain] ⛰️ as
  `cocoon:extensionHostMessage`. It receives [`Cocoon`][Cocoon] 🦋 replies on
  the `cocoon:extensionHostReply` Tauri event.
- `context.configuration()` caches `MountainGetWorkbenchConfiguration`; the
  `process` surface adopts `platform`, `arch`, `userEnv`, `versions` and `cwd`
  from it. `webFrame` caches zoom, writes the `--zoom-level` CSS custom property
  and forwards `window:setZoom` / `window:getZoom`; `webUtils.getPathForFile`
  returns a recorded drag-drop host path when the basename matches, else
  `file://<name>`.
- `land-preload-ready` is dispatched once the surface exists.

`Source/Function/Install/Function/Install.ts` is the single-flight installer
used by [`Sky`][Sky] 🌌's wrapper. It resolves configuration, installs
`window.preloadGlobals` and `window.vscode`, and sets
`window.__WIND_PRELOAD_READY__ = true`. `Install()` never rejects.

A failure calls `Fallback()`, which uses a pre-existing bridge on `window` when
present or installs a minimal shim whose `invoke` rejects with
`Wind preload fallback: no IPC bridge available`.

`ResolveConfiguration` reads the served product document and resolves
`NativeHostGetEnvironmentPaths`, `WindowGetZoom` and
`MountainGetWorkbenchConfiguration`. It derives the workspace from `?folder=`.
`CreateProcess` turns the host facts into the sandbox `process` surface.

`Source/Function/MessagePort/AcquireExtensionHostPort.ts` implements the
extension-host handshake (`startExtensionHostMessagePortResult`). `Install.ts`
installs that real Cocoon-backed relay as `ipcMessagePort.acquire` and sets
`__LAND_EXTHOST_NATIVE_RPC__`. The shared-process handshake is answered by the
[`Rest`][Rest] ⛱️ IPC renderer polyfill.

---

## Main Process Service 🌐

`TauriMainProcessService` is a drop-in replacement for `VS Code`'s
`ElectronIPCMainProcessService`. It caches one `TauriChannel` per requested
channel name, resolves its wire prefix with `ResolveRoute`, and dispatches every
call through the resolved tier and the `MountainDispatch` seam:

- `channel.call()` short-circuits the fire-and-forget `logger` channel and
  resolves the route prefix's tier: `Node` sends the call to
  [`Cocoon`][Cocoon] 🦋 through [`Mountain`][Mountain] ⛰️'s `cocoon:request`
  relay.
- `WebSocket` sends it to [`Mist`][Mist] 🌫️ when `TierWebSocket` is not
  `Disabled` and [`Mist`][Mist] 🌫️ is available, otherwise to
  [`Mountain`][Mountain] ⛰️.
- `NodeDeferred` tries [`Mountain`][Mountain] ⛰️ first and falls through to
  [`Cocoon`][Cocoon] 🦋 on `undefined` or error.
- Every other tier calls [`Mountain`][Mountain] ⛰️ through `MountainDispatch`. A
  missing route, stub or dispatch rejects with `IPCChannelError`.
- `channel.listen()` resolves through `ChannelEventBridge` when the route
  selects the `sky://` event bridge ([`Sky`][Sky] 🌌 workbench or
  `TauriEvents`). It uses the dispatch's `Listen` (gRPC `Watch`) when available,
  `readFileStream` for `localFilesystem`, or a traced no-op.
- `LocalFileSystemChannel` is built from the generated
  `Source/Service/Generated/IPCStat.ts`; `readFile` and `read` results are
  reshaped into `VSBuffer`-shaped objects and file-system errors are marked with
  `FileSystemProviderError` tokens.

`MountainDispatch` is the single request boundary. The default
`TauriMountainDispatch` sends `MountainIPCInvoke` through
`RequestWithCorrelation`, wrapped by `IPCInterceptor` when the shim is enabled.
`CreategRPCMountainDispatch(Client)` in `Source/Service/gRPCChannelClient.ts`
adapts the same seam to `Vine.RendererService.Call` and `Notify`, so stubs,
tiers, routing and file-system shaping are shared.

`Correlation` mints a `correlationID` for every outbound `MountainIPCInvoke` and
places it beside `method` / `params`, never inside `params`. Cancellation sends
a `MountainIPCReceiveMessage` envelope with `channel: "wind"`, `Kind: "Cancel"`,
`Type: "cancel"` and a `Reason`, and rejects the caller with `CancelledError`. A
caller that is already cancelled sends nothing.

```jsonc
// invoke args of the Tauri command `MountainIPCInvoke`
{ "method": "search:findInFiles", "params": [ ... ], "correlationID": "wind-1a2b3c4d-17" }
```

### Transport Clients 🚦

| Client                    | Selection                                                                      | Wire                                                                                |
| ------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `TauriMainProcessService` | `TauriIPC` or `TauriChannel` with `Workbench=Sky`, or `TauriEvents`            | `MountainIPCInvoke`, `MountainIPCReceiveMessage`, `sky://` events                   |
| `TauriChannelClient`      | Vanilla workbench routes (`TauriIPC` or `TauriChannel`, `Workbench != Sky`)    | `MountainChannelFrame` binary framing; vanilla `IPCClient` / `ChannelClient` frames |
| `gRPCChannelClient`       | `VinegRPC` or `VinegRPCWeb`                                                    | `Vine.RendererService` `/Call`, `/Notify`, `/Cancel`, `/OpenStream`, `/Watch`       |
| `ServerWebSocketClient`   | `ServerWS` routes                                                              | Vanilla IPC net wire over WebSocket to the Node server                              |
| `MistWebSocketTransport`  | `WebSocket` tier (`TierWebSocket` not `Disabled`, [`Mist`][Mist] 🌫️ available) | `ws://127.0.0.1:<port>/?secret=<secret>` JSON RPC                                   |

- `TauriChannelClient` (`Source/Service/TauriChannelClient.ts`) dynamically
  imports the vanilla `IPCClient` and `VSBuffer` from [`Rest`][Rest] ⛱️ and
  speaks the R5 `MountainChannelFrame` command/event.
- The first frame is the serialized client `ctx`, followed by `ChannelClient`
  request frames and `ChannelServer` response/event frames; no Wind-private
  framing.
- Frames sent in one turn coalesce into one `{ batch: string }` invoke (base64
  of big-endian length-prefixed concatenated frames; a single frame keeps
  `{ frame: number[] }`). A batch reply carries every produced reply frame in
  order.
- Pending frames and in-flight invokes are bounded by Transport Policy limits,
  with explicit `TauriChannel backpressure:` refusal.
- `gRPCChannelClient` (`Source/Service/gRPCChannelClient.ts`) selects `NativeH2`
  for `Node`/`Server`/[`Cocoon`][Cocoon] 🦋/worker-`Node` runtimes and
  `ConnectWeb` for `Browser`/`Tauri` webviews. `NativeH2` supports cleartext
  HTTP/2 and TLS; a non-loopback `https://` endpoint without `CaPath` is refused
  before connect.
- Endpoint and token resolution order is explicit options, renderer globals
  injected by [`Mountain`][Mountain] ⛰️ (`__LAND_GRPC_ENDPOINT__`,
  `__LAND_GRPC_TOKEN__`, `__LAND_GRPC_SHELL__`, `__LAND_GRPC_CA__`),
  `__LAND_HOST__` fields, `process.env` (`LAND_MOUNTAIN_GRPC`,
  `VINE_AUTH_TOKEN`, `LAND_MOUNTAIN_GRPC_CA`) and the loopback default.
- The token travels in the `x-vine-auth-token` metadata header. The
  `__LAND_GRPC_*` globals are frozen `__LAND_*` SCREAMING_SNAKE_CASE renderer
  wire names (`GRPC` uppercase by convention), preserved verbatim across
  Mountain/Sky/Wind.
- `NativeH2` bounds the `OpenStream` outbound queue (pre-connect and
  connected-stream backpressure) by the Transport Policy `gRPC_SINK_CAPACITY`.
  Overflow refuses `Call`/`Notify` with a typed `gRPCError`
  (`ResourceExhausted`), `Cancel` stays best-effort, and a connected stream
  whose `write()` returns `false` resumes FIFO on `drain`.
- The transport is the single gRPC framing owner for `OpenStream`. `ConnectWeb`
  speaks gRPC-Web unary and server-streaming `Watch`; bidirectional `OpenStream`
  falls back to unary `Call` plus `Watch`.
- `ServerWebSocketClient` (`Source/Service/ServerWebSocketClient.ts`) wraps the
  vanilla `Protocol` and `IPCClient` over a binary WebSocket; the 13-byte
  `ProtocolMessage` header and VQL payloads stay vanilla.
- `MistWebSocketTransport` (`Source/Service/MistWebSocketTransport.ts`) connects
  with the secret as both `?secret=` and WebSocket subprotocol. It defaults each
  call to a 5 s deadline (15 s ceiling) and rejects with `MistTimeoutError`. It
  backs off from 100 ms to 5 s and marks the transport dead after 30 s.

`RendererRegistry` creates one renderer instance per `window:<WindowID>` or
`host:<HostID>` scope for multi-window (R35) and multi-host (R16/R37) routes. It
creates a `gRPCChannelClient` for `VinegRPC`/`VinegRPCWeb`, otherwise a
`TauriMainProcessService`. A headless route (R33/R34) refuses to create a
renderer.

`OfflineCache` derives the service-worker cache name
`land-workbench-<increment>` from `__INCREMENT__` and registers the worker for
the offline/PWA route (R40).

Service modules trace with `performance.mark()` / `performance.measure()` and
the buffered `RenderDevLog` sink, never `console.*`. `RenderDevLog` queues at
most 20 entries per 100 ms window and reports the dropped count on the next
flush.

---

## Channel Routing 🧭

Channel ids come from the generated `Source/IPC/Channel.Table.ts` registry
re-exported by `Source/IPC/Channel.ts`, the `TypeScript` mirror of
[`Common`][Common] 🧑🏻‍🏭's channel registry. The compact
`Source/IPC/Channel.Constants.ts` projection carries startup route prefixes and
channels. Aliases and predicate prefixes come from the generated
`Source/IPC/ChannelRouteMap.ts`, which also carries `ChannelRouteTier`, the
route prefix → tier capability table projected from [`Common`][Common] 🧑🏻‍🏭's
`Route::Tier`. No route is authored in [`Wind`][Wind] 🍃.

- `ResolveRoute` returns `ChannelRouteAlias[ChannelName]` when present, else
  `ChannelName` when it is in the generated route prefixes or predicate
  prefixes, else `null`; the caller treats `null` as a miss.
- There is no stub table: every command falls through to route/tier dispatch; an
  unhandled channel rejects with `PromiseError` carrying the `202`
  `__IPC_ERROR__` sentinel.
- `TierIPC` accepts [`Mountain`][Mountain] ⛰️ (default), `NodeDeferred` and
  `Node`. Per-subsystem overrides exist for `Terminal`, `SCM`, `Debug`,
  `LanguageFeatures`, `Search`, `OutputChannel`, `NativeHost`, `TreeView`,
  `Storage`, `Model`, `Tasks`, `Auth`, `Encryption`, `ExtensionHost` and
  `WebSocket`. `Tasks` defaults to `Node` and `Auth` defaults to `Mountain`;
  `TierWebSocket` defaults to `Disabled`; `TierExtensionHost` follows the route
  (`Disabled` when `ExtensionHost=None`, `Process` otherwise) unless set
  explicitly. Unknown prefixes fall back to `TierIPC`.
- Tier values resolve from the generated `Source/Utility/Tier.ts` defaults, the
  runtime `globalThis.__LandTiers` injection and the `Tier*` keys of the
  resolved environment. `TiersOf(Env)` applies the injected map first and the
  `Env` keys after it, so an explicit environment key wins over the injected
  map. The generated `Tier` reader itself applies `globalThis.__LandTiers`
  before `import.meta.env` when `__DEV__` is true. `TierOf(Route, Name)` returns
  one tier value from the route record.
- `SelectTransport(Route)` and `RendererPlan(Route)` select the renderer,
  `MainProcessService` and `Bridge`, and expose the route flags `Headless`,
  `Embedded`, `Remote`, `Offline`, `Windows`, `Workspace` and `Hosts`.
- `ChannelEventBridge` maps a channel and event name to a `sky://` event plus an
  optional payload `Map`. Generated rows live in
  `Source/IPC/Generated/ChannelEvent.ts`; authored payload reshapers live in
  `Source/IPC/ChannelEvent.ts`. One table, two readers: this service and
  [`Rest`][Rest] ⛱️'s `IPCRenderer` polyfill.
- The `sky://` event bridge is active only for the [`Sky`][Sky] 🌌 workbench or
  an explicit `TauriEvents` route; vanilla workbench routes use the dispatch's
  `Listen` (gRPC `Watch`) when present, otherwise a traced no-op.

---

## Route Catalog 🧬

[`Wind`][Wind] 🍃 tracks no generated surface tree: [`Sky`][Sky] 🌌 resolves its
workbench surface locally. [`Wind`][Wind] 🍃's route reader is
`Source/Configuration/Route.ts` (the single `Route` record and `ResolveRoute`)
plus `Source/Configuration/RouteCatalog.ts` and
`Source/Configuration/RouteCatalog/Value/RouteCatalog.ts` (the `R1`-`R43`
catalog).

- `Route` carries `Name`, `Variant`, `Shell`, `Workbench`, `ExtensionHost`,
  `Transport`, `Compile`, `Axes`, `ProductFlavor`, `Flavor`, `Tiers` and
  `Digest`. `ResolveRoute` reads the flat manifest fields (`LandRoute`,
  `LandShell`, `LandWorkbench`, `LandExtensionHost`, `LandTransport`,
  `LandCompile`, `LandVariant`, `LandProfile`, `LandFlavor`, plus `LandHosts`,
  `LandOffline`, `LandWindows` and `LandWorkspace`) when present, otherwise maps
  the build environment through the generated `ShellVariants`, `Profiles`,
  `Overlays` and `RoutePresets` (emitted by `Maintain.Codegen.Route` from
  `Common::Domain::Route::{Profiles,Overlays,Routes}` + `RouteShell::Table`: 48
  profiles, 48 profile routes, 17 overlays, 10 shell variants; no legacy hand
  mirrors). `ProfileRoutes` maps every non-debug-mountain build profile to its
  route id.
- `ValidateRoute` enforces the route invariants and `ResolveRoute` throws
  `Route.Refused: ...` on any violation. `DigestOf` computes a stable FNV-1a
  32-bit hex digest of the canonical record. `ShimLevelOf(Route)` resolves the
  build-time `__LandTier_Shim__` define, then `Route.Tiers["Shim"]`, then
  `None`.
- `RouteCatalog` maps every route id `R1`..`R43` to one `CatalogEntry` (`ID`,
  `Title`, `Shape`, optional `Axes`, `Status`, `Notes`). `Status` (a
  `CatalogStatus` value) describes [`Wind`][Wind] 🍃's renderer readiness, not
  [`Mountain`][Mountain] ⛰️'s route branch. `ResolveRoute({ LandRoute: "R30" })`
  resolves the catalog shape through the single Route manifest, and
  `Test/RouteFamilies.test.ts` proves the ids are unique and complete.
- Generated mirrors [`Wind`][Wind] 🍃 tracks under `Source/` are checked by
  `Maintain Codegen <Operation> --Check`: `Source/IPC/Channel.ts`,
  `Source/IPC/Channel.Constants.ts`, `Source/IPC/Channel.Table.ts`,
  `Source/IPC/ChannelRouteMap.ts`, `Source/IPC/SkyEvent.ts`,
  `Source/IPC/Generated/ChannelEvent.ts`, `Source/Configuration/Defines.ts`,
  `Source/Utility/Tier.ts`, `Source/Service/Generated/IPCStat.ts` and
  `Source/Transport/Generated/SurfaceDescriptor.ts`. `Configuration/` is
  compiled output from `Source/Configuration/`.

---

## Shim Layer 🔬

`Source/Shim/Type.ts` defines the shared contract: `ShimLevel` (`None`, `Proxy`,
`Replace`, `Own`, `Preempt`), `SwallowAction` (`SWALLOW`, `PASSTHROUGH`,
`MIXED`, `DISCARD`) and `RedirectTarget` ([`Wind`][Wind] 🍃,
[`Cocoon`][Cocoon] 🦋, [`Mountain`][Mountain] ⛰️, [`Sky`][Sky] 🌌, `None`), plus
`SwallowRule`, `SwallowDecision`, `RedirectHandler`, `FlowDirection` and
`ShimEvent`.

`Gate` derives the flags from the build-time `__LandTier_Shim__` define when the
compiler substituted it, else `ShimLevelOf(WindRoute)`, else `None`. `IsEnabled`
is `Level !== "None"` and `IsProxy` is `Proxy`. `IsReplace` covers
`Replace`/`Own`/`Preempt`, `IsOwn` covers `Own`/`Preempt`, and `IsPreempt` is
`Preempt`. `TierShim` defaults to `None`; a `None` build folds `IsEnabled` to
`false` and dead-code-eliminates the shim modules.

- `SwallowMap` evaluates the generated `SwallowPolicy` rows of
  `Source/Transport/Generated/SurfaceDescriptor.ts` (`Family = SwallowPolicy`,
  `Shape = Swallow`, `Member` is the pattern and `Guard` is `SWALLOW:<Owner>` or
  `DISCARD:<Owner>`). First match wins; a pattern starting with `^` or
  containing `.*` is a regex, otherwise a prefix. The default is
  `PASSTHROUGH`/`None`; `loadDefaults()` loads only the generated rows.
- `RedirectBus` registers handlers and routes a swallowed event to the first
  matching pattern. A handler that throws is logged and rethrown.
- `ServiceRedirects` registers the generated
  `Source/Shim/Generated/ServiceRedirects.ts` rows, projected from
  `Common::Domain::WindBridge::Redirects`. It forwards swallowed
  `configuration:*`, `keybinding:*`, `notification:*`, `product:*`,
  `extensionGallery:*` and `extensionsGallery:*` families to
  [`Mountain`][Mountain] ⛰️, and dialogs map to `UserInterface.ShowOpenDialog` /
  `UserInterface.ShowSaveDialog`.
- `statusbar:*`, `$setStatusBarMessage` and `$disposeStatusBarMessage` forward
  through [`Mountain`][Mountain] ⛰️'s `DispatchFrontendCommand` frontend-command
  router. `theme:*` and `workbenchTheme:*` alias [`Mountain`][Mountain] ⛰️'s
  `themes:*` handlers.
- `QuickInputRedirect` answers `quickInput:showQuickPick` and
  `quickInput:showInputBox` through `__CEL_SERVICES__.QuickInput` with a
  `window.prompt` fallback.
- `IPCInterceptor` wraps `MountainIPCInvoke` when enabled and routes `SWALLOW`
  to [`Wind`][Wind] 🍃/[`Sky`][Sky] 🌌 (through `RedirectBus`),
  [`Mountain`][Mountain] ⛰️ (original invoke), or [`Cocoon`][Cocoon] 🦋
  (`cocoon:request`). `MIXED`, `DISCARD` and `PASSTHROUGH` keep their own
  behaviour.
- `EventInterceptor` registers the service redirects and, at `Own`/`Preempt`,
  replaces `EventTarget.prototype.addEventListener` for event types matched by
  `SwallowMap`. `AsyncProxy` batches zero-delay timers at `IsEnabled`.
- `NetworkProxy` is an inert module: [`Rest`][Rest] ⛱️ owns the telemetry
  endpoint rewrite and the `vscode-file://` polyfill.

> [!NOTE]
>
> `TierShim` defaults to `None` - zero overhead. The `IPCInterceptor` wrapper is
> dead-code-eliminated when the shim is off.

---

## Build and Telemetry ⚙️

- **Build:** `Source/prepublishOnly.sh` drives `Rest Compile` in three stages:
  `Source/Configuration/**` to `Configuration/`, `Source/**` to `Target/`
  (excluding `node_modules`, `.d.ts`, `/test/` and `Defines.ts`), then
  declarations with `tsc -p tsconfig.json` into `Target/`. `Source/Run.sh`
  re-executes it for the development loop. The script requires the
  `Source/Service/Generated/IPCStat.ts` intake (run
  `cargo run -p Maintain -- Codegen Contract` if it is missing).
  [`Wind`][Wind] 🍃 keeps its own build/smoke scripts (`Source/Run.sh`,
  `Source/prepublishOnly.sh`); [`Maintain`][Maintain] 💪🏻 owns the build, update
  and format CLI. Builds are single-Variant through
  `Maintain Build --Variant <name>` and `Maintain Build --Profile <name>`.
- **Defines:** `Source/Configuration/Defines.ts` is generated from
  [`Common`][Common] 🧑🏻‍🏭's define table and consumed by the [`Rest`][Rest] ⛱️
  compile. `Configuration/` is compiled output; `Target/` is build output.
- **Telemetry:** Telemetry is `OTLP`-only and dev-opt-in. The shared
  [.env.Land.Telemetry][.env.Land.Telemetry] configures `Pipe` (default
  `http://127.0.0.1:4318`), `Emit`, `Capture` and `Trace`; the current sample
  sets `Emit=false`, `Capture=false` and an empty `Trace`. `Record` gates
  [`Mountain`][Mountain] ⛰️'s dev-log file sink. Release builds ship with zero
  telemetry. Span timestamps are Unix-epoch nanoseconds. [`Wind`][Wind] 🍃
  contributes renderer `performance.mark()` / `performance.measure()` families
  (`land:config:*`, `land:install:*`, `land:exthost:*`, `land:<Tag>:<Message>`)
  observed by the renderer telemetry bridge.
- **Diagnostics:** `DisposableLeakTracker` is compiled out unless
  `__TRACK_DISPOSABLES__` is `true`; every export is a strict no-op otherwise.
  `RenderDevLog` is the buffered dev-log sink (20 entries per 100 ms window).

---

## Related Documentation 📖

- [Wind README][Wind README] - complete Element overview
- [Deep Dive][Deep Dive] - channel routing, events and the shim contract
- [Model/Channels][Model/Channels] - generated channel and service inventory
- [Sky][Sky Architecture] 🌌 - UI component layer ([`Wind`][Wind] 🍃 consumer)
- [Cocoon][Cocoon Architecture] 🦋 - vanilla `VS Code` extension host
  (single-process)
- [Mountain][Mountain Architecture] ⛰️ - backend (IPC target)
- [Rest][Rest Architecture] ⛱️ - compiled `VS Code` tree and bundler
- [Polyfills][Polyfills] - `Source/Preload.ts` and
  `Source/Function/Install/Function/Install.ts` surface details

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
[Deep Dive]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Documentation/GitHub/DeepDive.md
[.env.Land.Telemetry]:
	https://github.com/CodeEditorLand/Land/blob/Current/.env.Land.Telemetry
[Wind README]: https://github.com/CodeEditorLand/Wind/blob/Current/README.md
[Model/Channels]:
	https://github.com/CodeEditorLand/Wind/blob/Current/Model/Channels.md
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
