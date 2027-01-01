# Wind Deep Dive

[Wind](../../README.md) is the renderer-side `Electron` to `Tauri` compatibility
layer of the [Land](../../../../README.md) Code Editor. It supplies the surface
the compiled VS Code workbench assumes it is running against and translates that
surface onto `Tauri`.

[Wind](../../README.md) is not a VS Code service reimplementation. Channel ids,
route aliases, event wires and tier mirrors are generated from
[Common](../../../Common/Documentation/GitHub/README.md).
[Wind](../../README.md) owns the preload, the transport clients, the channel
bridge, the shim and the Route manifest and catalog
(`Source/Configuration/Route.ts`, `Source/Configuration/RouteCatalog.ts`).

This document covers the implementation of each component. The layer diagram and
module map live in [Architecture.md](./Architecture.md).

---

## Table of Contents

1. [Core Architecture Principles](#core-architecture-principles)
2. [Components](#components)
3. [Tier Configuration](#tier-configuration)
4. [Build, Telemetry and Diagnostics](#build-telemetry-and-diagnostics)
5. [Security](#security)
6. [Development Guidelines](#development-guidelines)
7. [Related Documentation](#related-documentation)

---

## Core Architecture Principles

| Principle                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Key Components Involved                                                                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VS Code Names the Channels                     | Channel ids come from the generated `Source/IPC/Channel.Table.ts` registry re-exported by `Source/IPC/Channel.ts`, the TypeScript mirror of [Common](../../../Common/Documentation/GitHub/README.md)'s channel registry. The compact `Source/IPC/Channel.Constants.ts` projection carries startup route prefixes and channels. Aliases and predicate prefixes come from the generated `Source/IPC/ChannelRouteMap.ts`, which also carries `ChannelRouteTier`. No route is authored in [Wind](../../README.md).                                                                                                                        | `Source/IPC/Channel.ts`, `Source/IPC/Channel.Constants.ts`, `Source/IPC/Channel.Table.ts`, `Source/IPC/ChannelRoute.ts`, `Source/IPC/ChannelRouteMap.ts` |
| Route Selects the Wire                         | `SelectTransport(Route)` chooses the renderer. It picks `TauriMainProcessService` for `TauriIPC` or `TauriChannel` with `Workbench=Sky`, or for `TauriEvents`. `TauriChannelClient` answers vanilla workbench routes, `gRPCChannelClient` answers `VinegRPC` / `VinegRPCWeb`, and `ServerWebSocketClient` answers `ServerWS`. There is no [Wind](../../README.md) channel bridge for `WebSocketDirect`, `ElectronIPC` or `None`. Every [Mountain](../../../Mountain/Documentation/GitHub/README.md) request crosses one `MountainDispatch` seam: Tauri `MountainIPCInvoke` by default, or `Vine.RendererService` for the gRPC routes. | `Source/Configuration/Route/Plan/SelectTransport.ts`, `Source/Transport/MountainDispatch.ts`, `Source/Service/TauriMainProcessService.ts`                |
| Tier Is Data                                   | `TierIPC` and the per-subsystem `Tier*` values resolve from the generated `Source/Utility/Tier.ts` defaults, `globalThis.__LandTiers` and the `Tier*` keys of the resolved environment. In `TiersOf(Env)`, injected tiers are applied first and the `Env` keys after, so an explicit environment key wins over the injected map. The generated `Tier` reader applies `globalThis.__LandTiers` before `import.meta.env` when `__DEV__` is true. A prefix with no mapping falls back to `TierIPC`.                                                                                                                                      | `Source/Utility/Tier.ts`, `Source/Configuration/Route/Resolve/TiersOf.ts`, `Source/Service/TauriMainProcessService/Tier/_ResolveTierForRoute.ts`         |
| No Silent Drops                                | Unroutable commands reject with `IPCChannelError`. Failed [Cocoon](../../../Cocoon/Documentation/GitHub/README.md) fallbacks reject with the real error. An unhandled channel rejects with `PromiseError` 202 `__IPC_ERROR__`. A cancelled call rejects with `CancelledError`. Nothing returns `undefined` to stand in for a failure that was swallowed.                                                                                                                                                                                                                                                                              | `Source/IPC/ChannelRoute.ts`, `Source/Service/Correlation.ts`, `Source/Service/TauriMainProcessService/Service/TauriChannel.ts`                          |
| [Wind](../../README.md) Owns the Route Catalog | `Source/Configuration/Route.ts` and `Source/Configuration/RouteCatalog.ts` are the single Route/Variant reader and the `R1`-`R43` catalog. [Wind](../../README.md) tracks no generated surface tree: [Sky](../../../Sky/Documentation/GitHub/README.md) resolves its workbench surface locally.                                                                                                                                                                                                                                                                                                                                       | `Source/Configuration/Route.ts`, `Source/Configuration/RouteCatalog.ts`                                                                                  |
| Shim Is Off by Default                         | `TierShim` defaults to `None`. `IPCInterceptor` is a passthrough, and the shim modules are dead-code-eliminated when it is.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `Source/Shim/`                                                                                                                                           |
| Zero `console.*` in Services                   | Service modules trace with `performance.mark()` / `performance.measure()` and the buffered `RenderDevLog` sink, never `console.log`. The generated tier reader prints one `[LandFix:Tier]` line.                                                                                                                                                                                                                                                                                                                                                                                                                                      | `Source/Service/TauriMainProcessService/Service/TauriChannel.ts`, `Source/Service/TauriMainProcessService/Trace/_DevLogForward.ts`                       |

---

## Components

### 1. Preload and Install

`Source/Preload.ts` runs in the `Tauri` webview before the workbench bundle
loads.

- **`window.vscode`** is built from `context`, `ipcMessagePort`, `ipcRenderer`,
  `process`, `webFrame` and `webUtils`. It is installed only under `IsTauri`
  (`window.__TAURI__` defined). A non-`Tauri` host records a `preload-shim` skip
  diagnostic and installs nothing.
- **Subscriptions** are tracked in a `Set` keyed by identity, not by channel.
  `once()` therefore disposes before the listener runs, and a disposal requested
  before `listen` resolves is honoured when it does.
- **Handshake:** `ipcMessagePort.acquire` creates a `MessageChannel` and posts
  `port2` under the nonce. It drives Ready (byte 2) and Initialized (byte 1),
  and forwards init data and extension-host RPC to
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) as
  `cocoon:extensionHostMessage`.
  [Cocoon](../../../Cocoon/Documentation/GitHub/README.md) replies arrive on the
  `cocoon:extensionHostReply` Tauri event.
- **Host facts:** `context.configuration()` caches
  `MountainGetWorkbenchConfiguration`. The `process` surface adopts `platform`,
  `arch`, `userEnv`, `versions` and `cwd` from it.
- **Zoom and file paths:** `webFrame` caches the zoom level and writes the
  `--zoom-level` CSS custom property. It forwards `window:setZoom` and
  `window:getZoom`. `webUtils.getPathForFile` returns a recorded drag-drop host
  path when the basename matches, else `file://<name>`.
- **Readiness:** it dispatches `land-preload-ready`.

`Source/Function/Install/Function/Install.ts` is the single-flight installer
used by [Sky](../../../Sky/Documentation/GitHub/README.md)'s wrapper. It
resolves configuration and installs `window.preloadGlobals` and `window.vscode`.
It sets `window.__WIND_PRELOAD_READY__ = true` and never rejects. A failure
calls `Fallback()`, which uses a pre-existing bridge on `window` when present or
installs a minimal shim whose `invoke` rejects with
`Wind preload fallback: no IPC bridge available`.

`ResolveConfiguration` fetches the served product document and resolves
`NativeHostGetEnvironmentPaths`, `WindowGetZoom` and
`MountainGetWorkbenchConfiguration`. It reads `?folder=` to emit `workspace` on
a `Tauri` host or `folderUri` in a browser, never both. It also resolves NLS and
product identity.

`CreateProcess` turns host facts into the sandbox `process` surface, and
`PathForFile` installs the `tauri://drag-drop` listener once. `Install.ts`
answers only the extension-host handshake
(`startExtensionHostMessagePortResult`) and sets `__LAND_EXTHOST_NATIVE_RPC__`.
The shared-process handshake is answered by the
[Rest](../../../Rest/Documentation/GitHub/README.md) IPC renderer polyfill. The
port implementation lives in
`Source/Function/MessagePort/AcquireExtensionHostPort.ts`.

Workbench code that must wait for the preload listens once:

```ts
await new Promise<void>((Resolve) => {
	if ((window as any).vscode) return Resolve();

	window.addEventListener("land-preload-ready", () => Resolve(), {
		once: true,
	});
});
```

### 2. `TauriMainProcessService`

`TauriMainProcessService` is a drop-in replacement for VS Code's
`ElectronIPCMainProcessService`. It caches one `TauriChannel` per requested
channel name and resolves its wire prefix with `ResolveRoute`.

- `channel.call()` short-circuits the fire-and-forget `logger` channel and
  dispatches by the resolved tier. There is no stub table.
- `Node` sends the call to
  [Cocoon](../../../Cocoon/Documentation/GitHub/README.md) through
  [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s
  `cocoon:request` relay.
- `WebSocket` sends it to [Mist](../../../Mist/Documentation/GitHub/README.md)
  when `TierWebSocket` is not `Disabled` and
  [Mist](../../../Mist/Documentation/GitHub/README.md) is available. Otherwise
  it falls back to [Mountain](../../../Mountain/Documentation/GitHub/README.md),
  unless the global `TierIPC` is `Node`, which propagates the
  [Mist](../../../Mist/Documentation/GitHub/README.md) error.
- `NodeDeferred` tries
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) first and falls
  through to [Cocoon](../../../Cocoon/Documentation/GitHub/README.md) on
  `undefined` or error.
- Every other tier calls
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) through
  `MountainDispatch`.
- `channel.listen()` resolves through `ChannelEventBridge` when the route
  selects the `sky://` event bridge
  ([Sky](../../../Sky/Documentation/GitHub/README.md) workbench or
  `TauriEvents`). It falls back to the dispatch's `Listen` (gRPC `Watch`) when
  available, to `readFileStream` for `localFilesystem`, or to a traced no-op.
- `LocalFileSystemChannel` is built from the generated
  `Source/Service/Generated/IPCStat.ts`. `readFile` and `read` results are
  reshaped into `VSBuffer`-shaped objects, and file-system errors are marked
  with `FileSystemProviderError` tokens.
- `registerChannel` is a no-op. `dispose()` clears the channel cache and
  disposes the dispatch. `InitializeWebSocket(port, secret)` delegates to
  `MistWebSocketTransport.Initialize`.
- Tiers and the renderer transport are read once from the single `Route` record
  (`WindRoute`). `TierOf(WindRoute, Name)` supplies every `Tier*` value, the
  route prefix to tier capability table is the generated `ChannelRouteTier`, and
  `SelectTransport(WindRoute)` decides whether the `sky://` event bridge is
  active.

`MountainDispatch` (`Source/Transport/MountainDispatch.ts`) is the one request
boundary. The default `TauriMountainDispatch` sends `MountainIPCInvoke` through
`RequestWithCorrelation`, wrapped by `IPCInterceptor` when the shim is enabled.
`CreategRPCMountainDispatch(Client)` in `Source/Service/gRPCChannelClient.ts`
adapts the same seam to `Vine.RendererService.Call` and `Notify`, so stubs,
tiers, routing and file-system shaping are shared.

```jsonc
// invoke args of the Tauri command `MountainIPCInvoke`
{ "method": "search:findInFiles", "params": [ ... ], "correlationID": "wind-1a2b3c4d-17" }
```

### 3. `Correlation` and Cancellation

`Source/Service/Correlation.ts` is the sender half of IPC cancellation.

- `NextCorrelationID()` returns `<ID_PREFIX>-<salt>-<counter>`, which is
  monotonic within the document and salted once per document with four random
  bytes. It binds Common's shared `CreateCorrelationIDMint("wind")`.
- `RequestWithCorrelation` sends `MountainIPCInvoke` with `correlationID` as a
  sibling of `method` and `params`, never inside `params`. A handler that reads
  the positional argument array never sees it.
- `RequestWithCancellation` is the shared cancellation race. The Tauri arm
  passes `EmitCancel`; the gRPC arm passes `RendererService.Cancel`. An
  already-cancelled caller sends nothing.
- A caller that walks away (abort signal, cancellation token or timeout) sends a
  `MountainIPCReceiveMessage` envelope scoped by `(channel, correlationID)` and
  is rejected with `CancelledError`.

```jsonc
// invoke args of the Tauri command `MountainIPCReceiveMessage`
{
	"message": {
		"channel": "wind",
		"data": {
			"CorrelationID": "wind-1a2b3c4d-17",
			"Kind": "Cancel",
			"Type": "cancel",
			"Reason": "aborted",
		},
		"sender": "wind",
		"timestamp": 1700000000000,
	},
}
```

`EmitCancel` is fire-and-forget.
[Mountain](../../../Mountain/Documentation/GitHub/README.md)'s acknowledgement
is not observed because the caller's promise is already settled.
[Sky](../../../Sky/Documentation/GitHub/README.md)'s bridge mirrors these wire
constants and envelopes and must change with this module.

### 4. `TauriChannelClient` (The R5 Binary IPC Renderer)

`Source/Service/TauriChannelClient.ts` is the R5 renderer `IMainProcessService`
over `Tauri` IPC binary framing.

- `ChannelFrameCommand` and `ChannelFrameEvent` are both
  `"MountainChannelFrame"`. The renderer sends one framed `VSBuffer` message as
  `invoke("MountainChannelFrame", { frame: number[] })`, or coalesces the frames
  sent in one turn into one compact
  `invoke("MountainChannelFrame", { batch: string })`, base64 of big-endian
  length-prefixed concatenated frames.
- [Mountain](../../../Mountain/Documentation/GitHub/README.md) replies with
  `{ frame?: number[] }` for a single frame or `{ batch?: string }` for a batch
  (every produced reply frame in order), or pushes frames through the
  `"MountainChannelFrame"` Tauri event `{ frame: number[] }` in arrival order.
- Pending frames (`TAURI_COALESCE_MAX_ITEMS` / `TAURI_COALESCE_MAX_BYTES`) and
  in-flight invokes (`TAURI_OUTBOUND_QUEUE_CAPACITY`) are bounded. An oversized
  frame or full pending queue is refused with a `TauriChannel backpressure:`
  error from `send`.
- `CreateTauriChannelProtocol(Options)` returns an `IProtocol`-shaped object
  (`send(message)`, `onMessage(listener)`, `dispose()`) carrying vanilla
  `VSBuffer` frames. `CreateTauriChannelClient(Options)` dynamically imports the
  vanilla `IPCClient` and `VSBuffer` from
  [Rest](../../../Rest/Documentation/GitHub/README.md) and returns
  `{ getChannel(name), registerChannel(name, channel), dispose(), protocol }`.
- Selection is only through `SelectTransport(Route)`:
  `MainProcessService === "TauriChannelClient"` for vanilla workbench routes
  (`Transport` is `TauriIPC` or `TauriChannel`, `Workbench` is not
  [Sky](../../../Sky/Documentation/GitHub/README.md)). The
  [Sky](../../../Sky/Documentation/GitHub/README.md) workbench keeps
  `TauriMainProcessService`.
- The wire format is the vanilla one. The first frame is the serialized client
  `ctx`, followed by `ChannelClient` request frames and `ChannelServer` response
  or event frames (vanilla IPC `RequestType` / `ResponseType` VQL
  serialization). [Wind](../../README.md) adds no private framing.
- [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s R5 branch must
  implement the matching `MountainChannelFrame` Tauri command and event. A host
  without `Tauri` traces `missing-invoke` and drops the frame; it never rejects
  the renderer boot.
- `TauriChannelClient` is asynchronous and stays owned by the vanilla workbench
  bootstrap. `RendererRegistry` keeps the `TauriMainProcessService` bridge for
  that route.

### 5. `gRPCChannelClient` (The Vine RendererService Client)

`Source/Service/gRPCChannelClient.ts` is the [Wind](../../README.md)
`IMainProcessService` over `Vine.RendererService`.

- `RendererServicePath` is `/Vine.RendererService`. Its five gRPC paths are
  `/Call` (`GenericRequest` to `GenericResponse`), `/Notify`
  (`GenericNotification` to `Empty`), `/Cancel` (`CancelOperationRequest` to
  `Empty`), `/OpenStream` (bidirectional `Envelope` stream) and `/Watch`
  (server-streaming `Envelope` notification subscription).
- `CreategRPCChannelClient(Options)` selects a strategy. `NativeH2` serves
  `Node`, `Server`, [Cocoon](../../../Cocoon/Documentation/GitHub/README.md) and
  worker-`Node` runtimes through dynamic `node:http2`: unary `Call`, `Notify`
  and `Cancel`, bidirectional `OpenStream` and server-streaming `Watch`.
- `ConnectWeb` serves `Browser` and `Tauri` webviews with gRPC-Web `fetch`:
  unary `Call`, `Notify` and `Cancel`, and server-streaming `Watch` with trailer
  frames. `OpenStream` falls back to unary `Call` plus `Watch`.
- Endpoint, token, shell and CA resolution order is explicit `Options`, the
  renderer globals injected by
  [Mountain](../../../Mountain/Documentation/GitHub/README.md)
  (`__LAND_GRPC_ENDPOINT__`, `__LAND_GRPC_TOKEN__`, `__LAND_GRPC_SHELL__`,
  `__LAND_GRPC_CA__`), `__LAND_HOST__` fields, `process.env`
  (`LAND_MOUNTAIN_GRPC`, `VINE_AUTH_TOKEN`, `LAND_MOUNTAIN_GRPC_CA`) and the
  loopback default.
- The token travels in the `x-vine-auth-token` metadata header. The
  `__LAND_GRPC_*` globals are frozen `__LAND_*` SCREAMING_SNAKE_CASE renderer
  wire names, preserved verbatim across Mountain, Sky and Wind.
- `NativeH2` supports cleartext HTTP/2 and TLS. Without `CaPath`, only loopback
  endpoints (`127.*`, `localhost`, `::1`) accept a self-signed certificate. A
  non-loopback `https://` endpoint without `CaPath` is refused before connect.
- `Call(Method, Params?, Options?)` sends `RendererService.Call` under a string
  `CorrelationID` mapped to a per-connection `u64 RequestIdentifier`. A
  cancellation from `Signal`, `Token` or `TimeoutMs` sends
  `RendererService.Cancel` for that identifier and rejects with
  `CancelledError`.
- `Notify` sends `RendererService.Notify`. `Cancel` sends
  `RendererService.Cancel` for a correlation id or numeric identifier.
- `OpenStream(Handlers?)` multiplexes `Envelope` Request, Notification and
  Cancel frames over one bidirectional stream and settles responses by
  `RequestIdentifier`. Every outbound envelope carries the last server
  `ChannelID` observed on the stream, `0` before the first frame.
- The session hands unframed `Envelope` bytes to the transport. The transport is
  the single gRPC framing owner.
- `NativeH2` bounds the pre-connect and backpressure outbound queue by
  `gRPC_SINK_CAPACITY`. Overflow rejects `Call` and `Notify` with a typed
  `gRPCError` (`ResourceExhausted`). `Cancel` remains best-effort and never
  throws, and connected frames resume FIFO on the HTTP/2 stream's `drain` event
  instead of being dropped.
- `Watch(Filter, Handler)` opens `RendererService.Watch` with the filter as the
  notification `Method` (`*` or empty means every channel) and delivers
  `{ Method, Payload, ChannelID }` for each `Envelope` notification frame.
- `getChannel(Name)` delegates to one `TauriMainProcessService` constructed with
  `CreategRPCMountainDispatch(this)`. Stubs, tiers, route-prefix routing,
  file-system shaping and `listen` reshaping stay in the single channel bridge.
  `registerChannel` is a no-op, and `dispose()` closes channels, streams,
  watches and the transport. Each client mints one connection id
  (`wind-grpc-<salt>-<n>`).
- The client is selected only when
  `SelectTransport(Route).MainProcessService === "gRPCChannelClient"`
  (`Transport` is `VinegRPC` or `VinegRPCWeb`).
- `Source/Transport/Codec.ts` is the shared proto3 wire codec and gRPC framing
  for every Land transport (`Vine.proto` generic messages, varints, gRPC
  framing, gRPC-Web trailers and Connect end-stream frames). It is
  runtime-neutral (`Uint8Array`, no `node:*` import, no `Buffer`).

Limits:

- `ConnectWeb` is binary gRPC-Web only and does not implement bidirectional
  `OpenStream` on the wire.
- `Call` error responses reject with `RendererRPCError` carrying the JSON-RPC
  `Code`, `Message` and `Data`, while a non-zero transport status rejects with
  `gRPCError`.
- `Watch` has no automatic reconnect.
- `NativeH2` `OpenStream` surfaces stream write failures as typed `gRPCError`
  and refuses queue overflow explicitly instead of dropping request frames.
- The module's tests are static and fake-transport only.

### 6. `ServerWebSocketClient` (The ServerWS Renderer)

`Source/Service/ServerWebSocketClient.ts` carries the `ServerWS` renderer over a
WebSocket to the Node server.

- `CreateServerWebSocketClient(URL, Options?)` connects a WebSocket to the Node
  server and returns the renderer `IMainProcessService` / `ChannelClient` over
  the vanilla IPC net wire. An `ISocket`-shaped adapter is wrapped by vanilla
  `Protocol` and `Client` (`IPCClient`). Frames therefore use the 13-byte
  `ProtocolMessage` header (`type|id|ack|length`) and the vanilla
  `ChannelClient` / `ChannelServer` VQL payloads, with no private framing.
- The adapter sets `binaryType = "arraybuffer"`, forwards `send` bytes as a
  binary WebSocket frame, delivers incoming `ArrayBuffer`, `Uint8Array` and
  `Blob` frames to `onData`, and fires `onClose` on a socket close.
  `CloseServerWebSocketClient(Client)` disposes the vanilla client and protocol
  and closes the WebSocket.
- It is selected only for `RendererPlan(Route).Renderer === "ServerWS"` (`R1`,
  `R2`, `R11`, `R12`, `R20`, `R27`, `R28`, `R29`, `R33`, `R38`). The renderer
  plan's `Bridge` is `ServerWS` and `MainProcessService` is `None`:
  [Wind](../../README.md)'s own channel bridge is not in that path.
- It fails loudly when WebSocket is unavailable or the connection closes, with
  no silent drop. Only binary frames are handled; a text frame is ignored and
  traced.

### 7. `MistWebSocketTransport` (The WebSocket Peer)

`Source/Service/MistWebSocketTransport.ts` is the WebSocket RPC transport to
[Mist](../../../Mist/Documentation/GitHub/README.md).

- `Initialize(port, secret)` connects once to
  `ws://127.0.0.1:<port>/?secret=<secret>`, with `<secret>` also sent as the
  WebSocket subprotocol. Later calls are ignored. `IsAvailable()` is true only
  when the socket is open and the transport has not been declared dead.
- `invoke(method, params, TimeoutMs?)` sends `{ id, method, params }` and
  rejects with `MistTimeoutError` when the reply misses the deadline. The
  deadline defaults to 5000 ms and is clamped to 15000 ms. An invalid value logs
  a warning and falls back to the default.
- `notify(method, params)` sends `{ id: null, method, params }` and ignores send
  errors.
- A closed socket drains pending calls with an error and reconnects after
  backoff steps from 100 ms to 5000 ms. After 30 s of failed attempts the
  transport is marked dead and pending calls are drained. `ResetTransport()` is
  the only way to restart after that.
- A malformed reply frame is dropped and warned at most 5 times per 10 s. The
  waiting call still times out rather than failing immediately. `invoke` rejects
  with a plain `Error` when the socket is not open.
- `TauriChannel` uses [Mist](../../../Mist/Documentation/GitHub/README.md) when
  the resolved route prefix tier is `WebSocket`, `TierWebSocket` is not
  `Disabled` and `MistWebSocketTransport.IsAvailable()` is true.
  `TauriMainProcessService.InitializeWebSocket(port, secret)` delegates to
  `Initialize`.

### 8. `ChannelEventBridge` (The Event Table)

`ChannelEventBridge` maps a channel and event name to a `sky://` event plus an
optional `Map` that reshapes the payload.

- The channel to event to wire rows come from
  `Source/IPC/Generated/ChannelEvent.ts` (`ChannelEventRows`). They are derived
  by `Maintain Codegen Sync` from
  [Common](../../../Common/Documentation/GitHub/README.md)'s `SkyEvent.rs` and
  `Channel.rs` registries and the
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) `sky://` emit
  sites.
- Every emitted event, including `extensions.onDidInstallExtensions`,
  `onInstallExtension`, `onUninstallExtension`, `file.fileChange`,
  `localPty.onDidChangeProperty` and `storage.onDidChangeStorage`, is generated
  from the authored semantic bindings in
  `CodegenSync::Sync::Registry::ChannelEvent::Bindings`. There are no
  hand-maintained rows in `Source/IPC/ChannelEvent.ts`.
- Every generated wire is validated at module load against the generated
  canonical SurfaceDescriptor rows. These are
  `Source/Transport/Generated/SurfaceDescriptor.ts` with `Family = SkyEvent`,
  `Shape = SkyEvent` and `Member` equal to the wire. A wire with no SkyEvent
  descriptor row fails instead of subscribing to nothing.
- Authored `Reshapers` map
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) payloads to VS
  Code shapes. `localPty` maps `{ id, data }` to `{ id, event }` for
  `onProcessData`, `{ id, code }` to `{ id, event }` for `onProcessExit`, and
  `{ id, pid, cwd? }` to `{ id, event: { cwd, pid, windowsPty } }` for
  `onProcessReady`. `onDidChangeProperty` maps `{ id, property, value }` to
  `{ id, property: { type, value } }`.
- `localFilesystem.fileChange` and `file.fileChange` map `sky://vfs/fileChange`
  to `IFileChange[]`. `storage.onDidChangeStorage` passes `{ changed, deleted }`
  through or maps [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s
  key-level payload. `extensions` install and uninstall events reshape to VS
  Code's event shapes.
- When `listen(event, argument)` supplies a watcher filter (a session id, a
  handle, or `{ handle }` / `{ sessionId }`), file-change payloads are filtered.
  A payload `sessionId` must equal the token. A payload `handle` must equal the
  token or start with `<token>:`. Payloads without either field pass through.
- One table, two readers: this service and
  [Rest](../../../Rest/Documentation/GitHub/README.md)'s `IPCRenderer` polyfill.
- The `sky://` event bridge is active only for the
  [Sky](../../../Sky/Documentation/GitHub/README.md) workbench or an explicit
  `TauriEvents` route. Vanilla workbench routes use the dispatch's `Listen`
  (gRPC `Watch`) when present, otherwise a traced no-op.
- Without an entry the subscription has no wire and never fires. No channel
  server exists, so `Tauri` `app.emit` events are the only substrate.

### 9. Route Manifest and Catalog (R1-R43)

[Wind](../../README.md) tracks no generated surface tree:
[Sky](../../../Sky/Documentation/GitHub/README.md) resolves its workbench
surface locally. [Wind](../../README.md)'s route reader is
`Source/Configuration/Route.ts` plus `Source/Configuration/RouteCatalog.ts` and
`Source/Configuration/RouteCatalog/Value/RouteCatalog.ts`.

- `Route` carries `Name`, `Variant`, `Shell`, `Workbench`, `ExtensionHost`,
  `Transport`, `Compile`, `Axes`, `ProductFlavor`, `Flavor`, `Tiers` and
  `Digest`.
- `ResolveRoute(Env?)` reads the flat manifest fields (`LandRoute`, `LandShell`,
  `LandWorkbench`, `LandExtensionHost`, `LandTransport`, `LandCompile`,
  `LandVariant`, `LandProfile`, `LandFlavor`, plus `LandHosts`, `LandOffline`,
  `LandWindows` and `LandWorkspace`) when present.
- Otherwise it maps the build environment through the generated `ShellVariants`,
  `Profiles`, `Overlays` and `RoutePresets`. These are emitted by
  `Maintain Codegen Route` from
  `Common::Domain::Route::{Profiles,Overlays,Routes}` plus `RouteShell::Table`:
  48 profiles, 48 profile routes, 17 overlays and 10 shell variants, with no
  legacy hand mirrors. `ProfileRoutes` maps every non-debug-mountain build
  profile to its route id.
- `ValidateRoute` enforces the route invariants. `ResolveRoute` throws
  `Route.Refused: ...` on any violation. `DigestOf` computes a stable FNV-1a
  32-bit hex digest of the canonical record. `ShimLevelOf(Route)` resolves the
  build-time `__LandTier_Shim__` define, then `Route.Tiers["Shim"]`, then
  `None`.
- `RouteCatalog` maps every route id `R1`..`R43` to one `CatalogEntry` (`ID`,
  `Title`, `Shape`, optional `Axes`, `Status`, `Notes`). `Status` (a
  `CatalogStatus` value) describes [Wind](../../README.md)'s renderer readiness,
  not [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s route
  branch. `ResolveRoute({ LandRoute: "R30" })` resolves the catalog shape
  through the single Route manifest.
- `Test/RouteFamilies.test.ts` proves the ids are unique and complete, and
  `Test/RouteParity.test.ts` checks Wind's profiles, overlays and presets
  against the Common `Domain/Route` tables and the Mountain
  `Route/Resolution/Validate.rs` vocabulary.
- Generated mirrors [Wind](../../README.md) tracks under `Source/` are checked
  by `Maintain Codegen <Operation> --Check`. These include
  `Source/IPC/Channel.ts`, `Source/IPC/Channel.Constants.ts`,
  `Source/IPC/Channel.Table.ts`, `Source/IPC/ChannelRouteMap.ts`,
  `Source/IPC/SkyEvent.ts`, `Source/IPC/Generated/ChannelEvent.ts`,
  `Source/Configuration/Defines.ts`, `Source/Utility/Tier.ts`,
  `Source/Service/Generated/IPCStat.ts` and
  `Source/Transport/Generated/SurfaceDescriptor.ts`. `Configuration/` is
  compiled output from `Source/Configuration/`.

### 10. `Shim` (The Optional Interception Layer)

`Source/Shim/Type.ts` defines the shared contract:

| Type             | Values                                                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ShimLevel`      | `None`, `Proxy`, `Replace`, `Own`, `Preempt`                                                                                                                                                                |
| `SwallowAction`  | `SWALLOW`, `PASSTHROUGH`, `MIXED`, `DISCARD`                                                                                                                                                                |
| `RedirectTarget` | [Wind](../../README.md), [Cocoon](../../../Cocoon/Documentation/GitHub/README.md), [Mountain](../../../Mountain/Documentation/GitHub/README.md), [Sky](../../../Sky/Documentation/GitHub/README.md), `None` |

`Gate` derives the flags from the build-time `__LandTier_Shim__` define when the
compiler substituted it, else `ShimLevelOf(WindRoute)`, else `None`. `IsEnabled`
is `Level !== "None"`, `IsProxy` is `Proxy`, `IsReplace` covers `Replace`, `Own`
and `Preempt`, `IsOwn` covers `Own` and `Preempt`, and `IsPreempt` is `Preempt`.
`TierShim` defaults to `None`; a `None` build folds `IsEnabled` to `false` and
dead-code-eliminates the shim modules.

- `SwallowMap` evaluates the generated
  `Source/Transport/Generated/SurfaceDescriptor.ts` `SwallowPolicy` rows:
  `Family = SwallowPolicy`, `Shape = Swallow`, `Member` is the pattern and
  `Guard` is `SWALLOW:<Owner>` or `DISCARD:<Owner>`. First match wins; a pattern
  starting with `^` or containing `.*` is a regex, otherwise a prefix. The
  default is `PASSTHROUGH` / `None`. `loadDefaults()` loads only the generated
  provider rows, while `load(rules)` can install parameter-aware rules for
  tests.
- `RedirectBus` registers handlers and routes a swallowed event to the first
  matching pattern. A handler that throws is logged and rethrown.
- `ServiceRedirects` registers the generated
  `Source/Shim/Generated/ServiceRedirects.ts` rows, projected from
  `Common::Domain::WindBridge::Redirects`, and forwards swallowed
  `configuration:*`, `keybinding:*`, `notification:*`, `product:*`,
  `extensionGallery:*` and `extensionsGallery:*` families to
  [Mountain](../../../Mountain/Documentation/GitHub/README.md). Dialogs map to
  `UserInterface.ShowOpenDialog` and `UserInterface.ShowSaveDialog`.
  `statusbar:*`, `$setStatusBarMessage` and `$disposeStatusBarMessage` forward
  through [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s
  `DispatchFrontendCommand` frontend-command router. `theme:*` and
  `workbenchTheme:*` alias
  [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s `themes:*`
  handlers.
- `QuickInputRedirect` answers `quickInput:showQuickPick` and
  `quickInput:showInputBox` through `__CEL_SERVICES__.QuickInput` with a
  `window.prompt` fallback.
- `IPCInterceptor` wraps `MountainIPCInvoke` when enabled. `SWALLOW` honours the
  decision's `redirectTo`: [Wind](../../README.md) and
  [Sky](../../../Sky/Documentation/GitHub/README.md) route to `RedirectBus`,
  rejecting with an explicit error when no handler is registered.
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) forwards to the
  original invoke. [Cocoon](../../../Cocoon/Documentation/GitHub/README.md)
  forwards through the original invoke as `cocoon:request` with
  `[method, params]`. `MIXED` routes to `RedirectBus` and fires the original
  without awaiting it. `DISCARD` returns `null`. `PASSTHROUGH` and any unknown
  action call the original.
- `EventInterceptor` registers the service redirects when enabled and, at `Own`
  / `Preempt`, replaces `EventTarget.prototype.addEventListener`. Listeners for
  event types matched by `SwallowMap` are registered on `RedirectBus` with the
  event type as pattern and are not attached to the DOM.
- `AsyncProxy` batches zero-delay timers at `IsEnabled`. `NetworkProxy` is an
  inert module because [Rest](../../../Rest/Documentation/GitHub/README.md) owns
  the telemetry endpoint rewrite and the `vscode-file://` polyfill.

### 11. `FileSystem` and `WorkbenchIntegration`

`Source/FileSystem/` provides the
[Mountain](../../../Mountain/Documentation/GitHub/README.md)-backed file system
provider.

- `FileSystemProvider` implements the VS Code-shaped `IFileSystemProvider`
  interface (`readFile`, `writeFile`, `readdir`, `stat`, `exists`, `delete`,
  `copy`, `move`, `rename`, `mkdir`, `readBinary`, `writeBinary`, `realpath`,
  `renameFileAtomic`, `watch`) against `MountainCommands` (`file:*` commands).
- `URI`, `FileType`, `FileSystemProviderError` and its error classes and guards
  live under `Source/FileSystem/`. `Source/IPC/FileSystemError.ts` classifies
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) errors into the
  VS Code `FileSystemProviderError` tokens.
- Watching registers `file:watch` and disposes through `file:unwatch`.
  [Mountain](../../../Mountain/Documentation/GitHub/README.md) emits changes as
  `sky://vfs/fileChange`.

`Source/Workbench/Implementation/WorkbenchIntegrationImplementation.ts` wraps
the provider for the browser workbench.

- `initialize(config)` waits for `window.vscode` and `window.monaco` within
  `config.initTimeout` (default 30000 ms). It registers the provider wrapper for
  `config.fileScheme ?? "file"`, configures the workspace and reaches
  `IntegrationComplete`.
- `registerProvider(scheme)` stores the wrapper on
  `window.__MOUNTAIN_FS_PROVIDER__` with
  `window.__MOUNTAIN_FS_SCHEME__ = scheme`. `configureWorkSpace(context)` stores
  `window.__WORKSPACE_CONTEXT__`.
- The browser workbench exposes no provider registration or service collection,
  so the provider is exposed only through these `window` globals.
  `serviceCollectionAccessible` is always `false`, `unregisterDefaultProviders`
  only records a flag, and `isWorkbenchReady` requires `window.vscode.workspace`
  and `window.monaco`.

### 12. `RendererRegistry`, `OfflineCache` and Bridge Registry

- `RendererRegistry` (`Source/Service/RendererRegistry.ts`) owns one renderer
  instance per renderer scope key: `window:<WindowID>` (`ForWindow`) and
  `host:<HostID>` (`ForHost`). The default factory creates a `gRPCChannelClient`
  for `VinegRPC` / `VinegRPCWeb`, otherwise a `TauriMainProcessService`.
- The same key returns the same instance and different keys return distinct
  instances. Multi-window (R35) and multi-host (R16/R37) routes therefore never
  share a channel cache across windows or hosts. `Dispose(Key)`,
  `DisposeWindow(WindowID)` and `DisposeHost(HostID)` drop one instance. A
  headless route (R33/R34) throws instead of creating one.
- `OfflineCache` (`Source/Service/OfflineCache.ts`) derives the service-worker
  cache name `land-workbench-<increment>` from `__INCREMENT__` (or
  `"Unversioned"` when the define is absent). It reports `IsOffline(Route)` from
  `RendererPlan(Route).Offline`, and registers the worker at scope `/` when the
  route is offline and `navigator.serviceWorker.register` exists. It does not
  write the service-worker script or unregister old caches.
- `Source/Registry/Tiles.ts` exposes `WindTiles`, the bridge tile rows projected
  from the common `WindBridge` schema rows
  (`Source/Registry/Tiles/Generated/WindTiles.ts`): `Kind` (`Native`, `Relay`,
  `Discard`, `Upstream`), `ID` (`WindBridge/<Module>/<Method>`), `Surface`,
  `Method`, `Path` and `Evidence`. `Known`, `Handle`, `Evidence_Of`,
  `Evidence_Errors` and `Path_Errors` expose the registry. `Test/Tiles.test.ts`
  proves the ids are unique and every `Path` exists.
- `Source/Export.ts` exposes `DIALECT` and `EXPORTS`, the custom export dialect
  and payload contracts scanned from source by
  [Exchange](../../../Exchange/Documentation/GitHub/README.md). It is not a
  runtime registry.

---

## Tier Configuration

`TierIPC` picks the default tier, and `Tier*` overrides one subsystem.

| Tier key               | Default                                                      | Allowed values                                                                                                                 |
| ---------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `TierIPC`              | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `NodeDeferred`, `Node`                                           |
| `TierTerminal`         | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierSCM`              | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierDebug`            | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierLanguageFeatures` | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierSearch`           | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierOutputChannel`    | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierNativeHost`       | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierTreeView`         | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierStorage`          | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierModel`            | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierEncryption`       | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`                                                           |
| `TierTasks`            | `Node`                                                       | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`, `WebSocket`                                              |
| `TierAuth`             | [Mountain](../../../Mountain/Documentation/GitHub/README.md) | [Mountain](../../../Mountain/Documentation/GitHub/README.md), `Node`, `WebSocket`                                              |
| `TierWebSocket`        | `Disabled`                                                   | `Disabled`, [Mountain](../../../Mountain/Documentation/GitHub/README.md), [Mist](../../../Mist/Documentation/GitHub/README.md) |
| `TierExtensionHost`    | `Process`                                                    | `Process`, `Disabled`                                                                                                          |
| `TierShim`             | `None`                                                       | `None`, `Proxy`, `Replace`, `Own`, `Preempt`                                                                                   |

`TiersOf(Env)` starts from the generated `Source/Utility/Tier.ts` defaults and
overlays `globalThis.__LandTiers`. It then overlays the `Tier*` keys from the
resolved environment (`process.env` and `import.meta.env`). An explicit
environment key wins over the injected map, which wins over the generated
default. The generated `Tier` reader itself applies `globalThis.__LandTiers`
before `import.meta.env` when `__DEV__` is true.

`Route.Tiers` is consumed through `TierOf(Route, Name)`. `ShimLevelOf(Route)`
resolves `TierShim` through the build-time `__LandTier_Shim__` define, then
`Route.Tiers["Shim"]`, then `None`. `TierExtensionHost` follows the route
(`Disabled` when `ExtensionHost=None`, `Process` otherwise) unless explicitly
set.

```bash
TierIPC=Mountain        # Mountain (default) | NodeDeferred | Node
TierTerminal=Node
TierTasks=Node          # Tasks defaults to Node
TierAuth=Mountain       # Auth defaults to Mountain (native Authentication::ContractAuthentication)
TierWebSocket=Disabled  # Disabled (default) | Mountain | Mist
TierExtensionHost=Process
TierShim=None           # None (default) | Proxy | Replace | Own | Preempt
```

Per-subsystem keys: `TierTerminal`, `TierSCM`, `TierDebug`,
`TierLanguageFeatures`, `TierSearch`, `TierOutputChannel`, `TierNativeHost`,
`TierTreeView`, `TierStorage`, `TierModel`, `TierTasks`, `TierAuth`,
`TierWebSocket`, `TierEncryption`, `TierExtensionHost` and `TierShim`.

```ts
// Runtime injection - merged over generated defaults; an explicit Tier* env key wins
globalThis.__LandTiers = { TierIPC: "NodeDeferred", TierTerminal: "Node" };
```

---

## Build, Telemetry and Diagnostics

- **Build:** `Source/prepublishOnly.sh` drives `Rest Compile` in three stages.
  Stage one compiles `Source/Configuration/**` to `Configuration/`. Stage two
  compiles `Source/**` to `Target/`, excluding `node_modules`, `.d.ts`, `/test/`
  and `Defines.ts`. Stage three emits declarations with `tsc -p tsconfig.json`
  into `Target/`.
- `Source/Run.sh` re-executes it for the development loop. The script requires
  the `Source/Service/Generated/IPCStat.ts` intake; run
  `cargo run -p Maintain -- Codegen Contract` if it is missing.
  [Wind](../../README.md) keeps its own build and smoke scripts
  (`Source/Run.sh`, `Source/prepublishOnly.sh`).
  [Maintain](../../../Maintain/Documentation/GitHub/README.md) owns the build,
  update and format CLI. Builds are single-Variant through
  `Maintain Build --Variant <name>` and `Maintain Build --Profile <name>`.
- **Defines:** `Source/Configuration/Defines.ts` is generated from
  [Common](../../../Common/Documentation/GitHub/README.md)'s define table and
  consumed by the [Rest](../../../Rest/Documentation/GitHub/README.md) compile.
  `Configuration/` is compiled output; `Target/` is build output.
- **Telemetry:** Telemetry is `OTLP`-only and dev-opt-in. The shared
  [`.env.Land.Telemetry`](../../../../.env.Land.Telemetry) configures `Pipe`
  (default `http://127.0.0.1:4318`), `Emit`, `Capture` and `Trace`. The current
  sample sets `Emit=false`, `Capture=false` and an empty `Trace`. `Record` gates
  [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s dev-log file
  sink. Release builds ship with zero telemetry. Span timestamps are Unix-epoch
  nanoseconds.
- [Wind](../../README.md) contributes renderer `performance.mark()` and
  `performance.measure()` families (`land:config:*`, `land:install:*`,
  `land:exthost:*`, `land:<Tag>:<Message>`) observed by the renderer telemetry
  bridge.
- **Dev diagnostics:** `DisposableLeakTracker` is a port of VS Code's
  `TRACK_DISPOSABLES` tracker. It keeps an allocation stack per tracked
  disposable and a 3 s deferred check. It is compiled out unless
  `__TRACK_DISPOSABLES__` is `true`, and every export is a strict no-op
  otherwise.
- **`RenderDevLog`:** a fire-and-forget sink with a 20-entry cap per 100 ms
  window. Entries beyond the cap are dropped, and the dropped count is reported
  on the next flush.
- **Defines vocabulary:** `Source/Configuration/Defines.ts` carries `__DEV__`,
  `__INCREMENT__`, `__TRACK_DISPOSABLES__` and the `import.meta.env.*` keys
  (`Capture`, `Disable`, `DisableUIFixes`, `Emit`, `Pipe`, `Render`, `Smoke`,
  `Trace`) resolved by `ResolveDefines`.

---

## Security

- **`window.vscode` is installed only under `Tauri`.** `Source/Preload.ts`
  checks `IsTauri` (`window.__TAURI__` defined). A non-`Tauri` host records a
  skip diagnostic and installs nothing.
  `Source/Function/Install/Function/Install.ts` only runs when `window` exists
  and resolves configuration. `Fallback()` installs a minimal shim whose
  `invoke` rejects.
- **No channel reaches an undeclared command.** `ResolveRoute` returns `null`
  when no prefix in the generated `Channel` registry owns the id, and
  `TauriChannel` throws `IPCChannelError` when no route, stub or dispatch is
  available.
- **The correlation id never enters `params`.** It is a sibling of `method` and
  `params`, and cancel envelopes are scoped by `(channel, correlationID)`.
- **WebSocket authentication is explicit.**
  [Mist](../../../Mist/Documentation/GitHub/README.md) uses the secret as both
  `?secret=` and the WebSocket subprotocol, with deadlines and backoff.
  `ServerWS` fails loudly on an unavailable WebSocket or a closed connection.
  [Vine](../../../Vine/Documentation/GitHub/README.md) gRPC uses the
  `x-vine-auth-token` metadata header, a loopback default endpoint and optional
  TLS. A non-loopback `https://` endpoint without `CaPath` is refused.
- **The shim is off by default** (`TierShim=None`).
- **Filesystem paths are bounded.** `webUtils.getPathForFile` returns a host
  path only when `Tauri`'s `tauri://drag-drop` event recorded one whose basename
  matches the file. Otherwise it returns `file://<name>`. Matching is
  basename-only, and a file chosen through an `<input type="file">` has no
  recorded host path.
- **Report a vulnerability** through the
  [Security Policy](https://github.com/CodeEditorLand/Wind/security/policy).

---

## Development Guidelines

### Adding a Channel Route

1. Add or confirm the channel id in
   [Common](../../../Common/Documentation/GitHub/README.md)'s channel registry
   (`Element/Common/Configuration/Source/Workbench/IPC/Channel.rs`). Route
   aliases, predicates, tier capability and swallow rows live beside it in the
   `Channel/Route` modules.
2. Regenerate the [Wind](../../README.md) mirrors with `Maintain Codegen Sync`
   (channels, route aliases, predicates, tiers, stubs, event rows and defines),
   `Maintain Codegen Transport` (the SurfaceDescriptor rows, including the
   swallow policy) and `Maintain Codegen Tier` (tier defaults). Verify with
   `Maintain Codegen <Operation> --Check`.
3. The route prefix to tier capability is authored in
   [Common](../../../Common/Documentation/GitHub/README.md)'s
   `Element/Common/Configuration/Source/Workbench/IPC/Channel/Route/Tier.rs` and
   projected into `Source/IPC/ChannelRouteMap.ts`.
   [Mountain](../../../Mountain/Documentation/GitHub/README.md)'s dispatcher
   gates on the same rows.
4. There is no stub table. Unhandled channels reject with `PromiseError` `202`
   `__IPC_ERROR__`. Add a real handler or route instead of a stub row.

### Testing

```bash
# Run from the Wind Element root.

# Vitest suite: Test/**/*.test.ts
pnpm run test

# Type-check against tsconfig.check.json
pnpm run type-check
```

`vitest.config.ts` defines `__DEV__=true`, `__TRACK_DISPOSABLES__=true` and
`__INCREMENT__="test"`. It includes `Test/**/*.test.ts` and pins the transform
tsconfig to `tsconfig.check.json`.

`Test/RouteFamilies.test.ts` proves the `R1`-`R43` catalog is unique and
complete. `Test/Route.test.ts`, `Test/RouteTier.test.ts`, `Test/Shim.test.ts`,
`Test/gRPCChannelClient.test.ts`, `Test/NativeH2Transport.test.ts`,
`Test/TauriChannelClient.test.ts`, `Test/ServerWebSocketClient.test.ts`,
`Test/Preload.test.ts` and `Test/Install.test.ts` cover the current surfaces.
`pnpm run Run` maps to `bash Source/Run.sh`; `pnpm run prepublishOnly` maps to
`bash Source/prepublishOnly.sh`.

---

## Related Documentation

- [Wind README](../../README.md) - complete Element overview
- [Architecture.md](./Architecture.md) - preload, transport, routing and tier
  structure
- [Model/Channels](../../Model/Channels.md) - generated channel and service
  inventory
- [Model/Services](../../Model/Services.md) - generated service inventory
- [Sky](../../../Sky/Documentation/GitHub/Architecture.md) - UI component layer
  ([Wind](../../README.md) consumer)
- [Cocoon](../../../Cocoon/Documentation/GitHub/Architecture.md) - vanilla VS
  Code extension host (single-process)
- [Mountain](../../../Mountain/Documentation/GitHub/Architecture.md) - backend
  (IPC target)
- [Polyfills](../../../../Documentation/GitHub/Polyfills.md) -
  `Source/Preload.ts` and `Source/Function/Install/Function/Install.ts` surface
  details

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Wind) |
[Report an Issue](https://github.com/CodeEditorLand/Wind/issues)
