<table>
	<tr>
		<td>
			<a href="https://github.com/CodeEditorLand/Wind" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Wind?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Wind?label=Update&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/last-commit/CodeEditorLand/Wind?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Update" title="Update" />
				</picture>
			</a>
			<br />
			<a href="https://github.com/CodeEditorLand/Wind" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/issues/CodeEditorLand/Wind?label=Issue&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/issues/CodeEditorLand/Wind?label=Issue&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/issues/CodeEditorLand/Wind?label=Issue&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Issue" title="Issue" />
				</picture>
			</a>
		</td>
		<td>
			<a href="https://github.com/CodeEditorLand/Wind" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/stars/CodeEditorLand/Wind?style=flat&label=Star&logo=github&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/stars/CodeEditorLand/Wind?style=flat&label=Star&logo=github&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/stars/CodeEditorLand/Wind?style=flat&label=Star&logo=github&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Star" title="Star" />
				</picture>
			</a>
			<br />
			<a href="https://github.com/CodeEditorLand/Wind" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Wind/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Wind/total?label=Download&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/downloads/CodeEditorLand/Wind/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Download" title="Download" />
				</picture>
			</a>
		</td>
	</tr>
</table>

---

# [**Wind**][Wind] 🍃

**Plane: Product** \ **Owner:** [`Wind`][Wind] 🍃 \ **Standard:**
`Wind-Bridge` - consumes observed/classified `RouteState` rows and generated
contracts; never reads `Research/Keys`, driver crates or `Research/` artifacts;
boundary audited by `Boundary` (`MaintainBoundary` / `ElementBoundary` gates)
and the local gates `Test/Boundary.test.ts`, `Test/Tiles.test.ts`,
`Test/Bridge.test.ts`, `Test/MainProcessService.test.ts`,
`Test/Preload.test.ts`, `Test/Install.test.ts`, `Test/FileSystem.test.ts`,
`Test/Workbench.test.ts`, `Test/MistTransport.test.ts`, `Test/Shim.test.ts`,
`Test/ShimInterceptors.test.ts`, `Test/Types.test.ts`, `Test/Tier.test.ts`,
`Test/ResolveConfiguration.test.ts`, `Test/Consumers.test.ts`,
`Test/Defines.test.ts`, `Test/Route.test.ts`, `Test/RouteTier.test.ts`,
`Test/RouteFamilies.test.ts`, `Test/RouteParity.test.ts`,
`Test/VariantProfiles.test.ts`, `Test/TauriChannelClient.test.ts`,
`Test/ServerWebSocketClient.test.ts`, `Test/WebSocketTier.test.ts`,
`Test/EmbeddedAssets.test.ts`, `Test/OfflineCache.test.ts`,
`Test/RendererRegistry.test.ts`, `Test/NoopChannels.test.ts`,
`Test/Redirects.test.ts`, `Test/KnowledgeEnvironment.test.ts`,
`Test/TransportCodec.test.ts`, `Test/gRPCChannelClient.test.ts`,
`Test/NativeH2Transport.test.ts`, `Test/VinegRPCRoute.test.ts` and
`Test/DisposableLeakTracker.test.ts`.

The `Electron` → `Tauri` Compatibility Layer for [`Land`][Land] 🏞️ 🍃

> **The `VS Code` workbench talks to its host through `IMainProcessService`:
> every panel interaction is a `channel.call()`, every notification is a
> `channel.listen()`, and the renderer expects `window.vscode` to exist before
> the first line of workbench code runs. `Tauri` offers neither - it offers
> `invoke` and `emit`.**

_"Every channel resolves to a wire prefix, every call carries a correlation id,
every event crosses as a `sky://` wire - and the renderer never learns it is not
running inside `Electron`."_

[![License: CC0-1.0](https://img.shields.io/badge/License-CC0_1.0-lightgrey.svg)](https://github.com/CodeEditorLand/Wind/tree/Current/LICENSE)
[![NPM Version](https://img.shields.io/npm/v/@codeeditorland/wind.svg)](https://www.npmjs.com/package/@codeeditorland/wind)
[![Node.js](https://img.shields.io/badge/Node.js-22+-5FA04E.svg?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Tauri API](https://img.shields.io/badge/Tauri_API-v2.13.0-blue.svg)](https://www.npmjs.com/package/@tauri-apps/api)

---

## Table of Contents 📑

1. [Overview](#overview)
2. [Key Features](#key-features)
3. [Core Architecture Principles](#core-architecture-principles)
4. [System Architecture](#system-architecture)
5. [Key Components](#key-components)
6. [Project Structure](#project-structure)
7. [In the Land Project](#in-the-land-project)
8. [Getting Started](#getting-started)
9. [Security](#security)
10. [Compatibility](#compatibility)
11. [API Reference](#api-reference)
12. [Related Documentation](#related-documentation)
13. [License](#license)
14. [Changelog](#changelog)
15. [Funding & Acknowledgements](#funding--acknowledgements)

---

## Overview 📋

[**Wind**][Wind] 🍃 is the renderer-side `Electron` → `Tauri` compatibility
layer of the [**Land**][Land] 🏞️ Code Editor. It supplies the surface the
compiled `VS Code` workbench assumes it is running against, and translates that
surface onto `Tauri`:

- **Preload** - `Source/Preload.ts` installs `window.vscode` (`context`,
  `ipcMessagePort`, `ipcRenderer`, `process`, `webFrame`, `webUtils`) only when
  the host is `Tauri` (`window.__TAURI__` defined); a non-`Tauri` host records a
  `preload-shim` skip diagnostic and installs nothing. It answers the
  extension-host `ipcMessagePort.acquire` handshake and dispatches
  `land-preload-ready`. `Source/Function/Install/Function/Install.ts` is the
  single-flight installer used by [`Sky`][Sky] 🌌's wrapper.
- **Route and transport selection** - `Source/Configuration/Route.ts` is the
  single Route/Variant manifest reader and
  `Source/Configuration/RouteCatalog.ts` maps `R1`-`R50`;
  `SelectTransport(Route)` and `RendererPlan(Route)` choose
  `TauriMainProcessService`, `TauriChannelClient`, `gRPCChannelClient`,
  `ServerWebSocketClient`, `MistWebSocketTransport` or a non-Wind renderer.
  Every [`Mountain`][Mountain] ⛰️ request crosses the `MountainDispatch` seam.
- **Routing** - `ResolveRoute` maps a channel id to the wire prefix declared by
  the generated `Channel` registry; `TierIPC` and the per-subsystem `Tier*`
  settings decide whether a prefix is served by [`Mountain`][Mountain] ⛰️, by
  [`Cocoon`][Cocoon] 🦋 through [`Mountain`][Mountain] ⛰️'s `cocoon:request`
  relay (`Node` / `NodeDeferred`), or by the [`Mist`][Mist] 🌫️ WebSocket peer
  (`WebSocket` tier).
- **Shim** - optional interception (`SwallowMap`, `RedirectBus`,
  `IPCInterceptor`, `EventInterceptor`, `ServiceRedirects`,
  `QuickInputRedirect`, `AsyncProxy`, `Gate`, `Type`; `NetworkProxy` is inert)
  gated behind `TierShim`, which defaults to `None`.

[`Wind`][Wind] 🍃 is what lets the `VS Code` workbench run inside Land's `Tauri`
shell. The workbench expects `Electron` IPC and `window.vscode`.
[`Wind`][Wind] 🍃 provides both, so the editor UI, commands, settings and
extension-facing services work without a rewrite of the workbench.

The same layer connects the renderer to the editor's services: files, search,
terminal, source control, debugging, language features and extensions. It routes
each call to the right backend and carries events back to the UI.

**[`Wind`][Wind] 🍃 is engineered to:**

- **Refuse rather than guess.** A channel with no declared wire prefix is a miss
  (`ResolveRoute` returns `null`) and the call rejects with `IPCChannelError`
  naming the channel and method; an unavailable Tauri invoke, a failed
  [`Cocoon`][Cocoon] 🦋 fallback and an unrouted command reject the same way.
  There is no stub table: every channel routes to [`Mountain`][Mountain] ⛰️ or
  [`Cocoon`][Cocoon] 🦋, and an unhandled channel rejects with a `PromiseError`
  carrying the `202` `__IPC_ERROR__` sentinel. A cancelled call is rejected with
  `CancelledError` instead of resolving with whatever the backend later returns.
- **Keep the wire data-driven.** Channel ids, wire prefixes, route aliases,
  route-prefix tiers, event bridges and tier capability rows are generated from
  `Element/Common`'s `Channel` and `SkyEvent` registries and projected into
  `Source/` mirrors - no routing data is authored in `TauriMainProcessService`.
- **Make the tier a deployment decision.** `TiersOf(Env)` starts from the
  generated `Source/Utility/Tier.ts` defaults, overlays
  `globalThis.__LandTiers`, then overlays explicit `Tier*` keys from the
  resolved environment, so the same bundle can send a subsystem to
  [`Mountain`][Mountain] ⛰️, `Node` or the [`Mist`][Mist] 🌫️ peer without a code
  change.
- **Keep the shim out of production.** `TierShim` defaults to `None`; a `None`
  build folds `Gate.IsEnabled` to `false` and dead-code-eliminates the shim
  modules.
- **Keep the channel service quiet.** `TauriMainProcessService` emits
  `performance.mark()` / `performance.measure()` traces and a buffered
  `RenderDevLog` sink instead of `console.*`.
- **Ship with OTLP-only telemetry.** Telemetry is `OTLP`-only and dev-opt-in;
  the shared `.env.Land.Telemetry` overlay sets `Emit=false`, `Capture=false`,
  an empty `Trace` and `Record=0`, and release builds ship with zero telemetry.

---

## Key Features 💧

- **`Preload` Surface.**

    `Source/Preload.ts` builds `window.vscode` from `context`, `ipcMessagePort`,
    `ipcRenderer`, `process`, `webFrame` and `webUtils`, and installs it only
    under `IsTauri` (`window.__TAURI__` defined). A non-`Tauri` host records a
    `preload-shim` skip diagnostic and installs nothing. Subscriptions are
    tracked in a `Set` keyed by identity (not by channel), so `once()` disposes
    before the listener runs. A disposal requested before `listen` resolves is
    honoured when it does. `ipcMessagePort.acquire` creates a `MessageChannel`,
    drives the Ready (byte 2) / Initialized (byte 1) handshake, forwards init
    data and extension-host RPC to [`Mountain`][Mountain] ⛰️ as
    `cocoon:extensionHostMessage`, and receives [`Cocoon`][Cocoon] 🦋 replies on
    the `cocoon:extensionHostReply` Tauri event. The config command
    `MountainGetWorkbenchConfiguration` supplies the runtime facts (`platform`,
    `arch`, `userEnv`, `versions`, `cwd`) that the process surface adopts when
    `context.configuration()` resolves. `webFrame` caches zoom, writes the
    `--zoom-level` CSS custom property and forwards `window:setZoom` /
    `window:getZoom`; `webUtils.getPathForFile` returns a recorded drag-drop
    host path when the basename matches, else `file://<name>`.

- **Drop-In `IMainProcessService`.**

    `Source/Service/TauriMainProcessService.ts` is a drop-in replacement for
    `VS Code`'s `ElectronIPCMainProcessService`. It caches one `TauriChannel`
    per requested channel name, resolves its wire prefix with `ResolveRoute`,
    and handles `channel.call()` and `channel.listen()`. `channel.call()`
    short-circuits the fire-and-forget `logger` channel, then dispatches by the
    resolved tier: `Node` to [`Cocoon`][Cocoon] 🦋 through `cocoon:request`,
    `WebSocket` to [`Mist`][Mist] 🌫️ when `TierWebSocket` is not `Disabled` and
    [`Mist`][Mist] 🌫️ is available, `NodeDeferred` to [`Mountain`][Mountain] ⛰️
    first and [`Cocoon`][Cocoon] 🦋 on `undefined` or error, and every other
    tier to [`Mountain`][Mountain] ⛰️ through `MountainDispatch`.
    `channel.listen()` resolves through `ChannelEventBridge` when the route
    selects the `sky://` event bridge ([`Sky`][Sky] 🌌 workbench or
    `TauriEvents`), through the dispatch's `Listen` (gRPC `Watch`) when
    available, through `readFileStream` for `localFilesystem`, or a traced
    no-op.

- **Route Manifest and Catalog.**

    `Source/Configuration/Route.ts` is the single reader of the Route/Variant
    manifest; `Source/Configuration/RouteCatalog.ts` (values under
    `Source/Configuration/RouteCatalog/Value/RouteCatalog.ts`) maps `R1`-`R50`
    to one `CatalogEntry`. `ResolveRoute` reads the flat `Land*` manifest fields
    when present, otherwise maps the build environment through `ShellVariants`,
    `Profiles`, `Overlays` and `RoutePresets`; `ValidateRoute` enforces the
    route invariants and `ResolveRoute` throws `Route.Refused: ...` on a
    violation. `SelectTransport(Route)` and `RendererPlan(Route)` select the
    renderer and expose the `Headless`, `Embedded`, `Remote`, `Offline`,
    `Windows`, `Workspace` and `Hosts` flags. [`Wind`][Wind] 🍃 tracks no
    generated surface tree; [`Sky`][Sky] 🌌 resolves its workbench surface
    locally.

- **Tiered Routing.**

    `ResolveRoute` resolves a channel id to a wire prefix using the generated
    `ChannelRouteMap` aliases and predicate prefixes, and returns `null` when
    the prefix set of the generated `Channel` registry does not own the id.
    `TierIPC` accepts [`Mountain`][Mountain] ⛰️ (default), `NodeDeferred` and
    `Node`. Per-subsystem `Tier*` overrides exist for `Terminal`, `SCM`,
    `Debug`, `LanguageFeatures`, `Search`, `OutputChannel`, `NativeHost`,
    `TreeView`, `Storage`, `Model`, `Tasks`, `Auth`, `Encryption`,
    `ExtensionHost` and `WebSocket`. `Tasks` and `Auth` default to `Node`;
    `TierWebSocket` defaults to `Disabled`; `TierExtensionHost` follows the
    route (`Disabled` when `ExtensionHost=None`, `Process` otherwise) unless set
    explicitly. Unknown prefixes fall back to `TierIPC`.

- **Channel Routing and Refusal Sentinel.**

    There is no stub table or warn-once bookkeeping: `ChannelStub.ts`,
    `ChannelStubMap.ts` and `WarnStub.ts` were deleted. Every IPC channel is
    served by a [`Mountain`][Mountain] ⛰️ handler or [`Cocoon`][Cocoon] 🦋
    fallback; an unhandled channel rejects with a `PromiseError` carrying the
    `202` `__IPC_ERROR__` sentinel.

- **Channel Events.**

    `ChannelEventBridge` maps a channel and event name to a `sky://` event plus
    an optional `Map` that reshapes the payload. Generated rows live in
    `Source/IPC/Generated/ChannelEvent.ts`; authored extras and reshapers live
    in `Source/IPC/ChannelEvent.ts`. One table, two readers: this service and
    [`Rest`][Rest] ⛱️'s `IPCRenderer` polyfill.

- **Channel Registry and Service Redirects.**

    `Source/IPC/Channel.Table.ts` mirrors the [`Common`][Common] 🧑🏻‍🏭 registry
    with 588 channel entries (584 colon wires and 4 non-colon wires) and is
    re-exported by the `Source/IPC/Channel.ts` barrel; the compact
    `Source/IPC/Channel.Constants.ts` module carries the route-prefix list and
    the four startup channel constants Preload and the extension-host port
    consume without evaluating the full table; `Source/IPC/SkyEvent.ts` mirrors
    all 182 `sky://` events in
    `Element/Common/Configuration/Source/Workbench/IPC/SkyEvent.rs`.
    `Source/Shim/ServiceRedirects.ts` registers the generated
    `Source/Shim/Generated/ServiceRedirects.ts` rows (projected from
    `Common::Domain::WindBridge::Redirects`) and forwards swallowed
    `configuration:*`, `keybinding:*`, `notification:*`, `product:*`,
    `extensionGallery:*` and `extensionsGallery:*` families to
    [`Mountain`][Mountain] ⛰️; dialogs map to `UserInterface.ShowOpenDialog` /
    `UserInterface.ShowSaveDialog`; `statusbar:*`, `$setStatusBarMessage` and
    `$disposeStatusBarMessage` forward through [`Mountain`][Mountain] ⛰️'s
    `DispatchFrontendCommand` frontend-command router; `theme:*` and
    `workbenchTheme:*` alias [`Mountain`][Mountain] ⛰️'s `themes:*` handlers.
    `Source/Shim/QuickInputRedirect.ts` answers `quickInput:showQuickPick` and
    `quickInput:showInputBox` through `__CEL_SERVICES__.QuickInput` with a
    `window.prompt` fallback. `Source/FileSystem/` implements the
    Mountain-backed provider: `exists` (`file:exists`), `rename`
    (`file:rename`), `watch` (`file:watch` / `file:unwatch`) and the rest of the
    `file:*` commands; [`Mountain`][Mountain] ⛰️ emits changes as
    `sky://vfs/fileChange`.

- **Renderer Transports.**

    `TauriMainProcessService` is the default bridge over `MountainIPCInvoke` and
    `sky://` events. `TauriChannelClient` speaks the R5 `MountainChannelFrame`
    binary framing; it dynamically imports the vanilla `IPCClient` and
    `VSBuffer` from [`Rest`][Rest] ⛱️, so the first frame is the serialized
    client `ctx`, followed by `ChannelClient` request frames and `ChannelServer`
    response/event frames; [`Wind`][Wind] 🍃 adds no private framing. Frames
    sent in one turn coalesce into one `{ batch: string }` invoke (base64 of
    big-endian length-prefixed concatenated frames; a single frame keeps the
    `{ frame: number[] }` wire) and the reply carries every produced reply frame
    in order; pending frames (`TAURI_COALESCE_MAX_ITEMS` /
    `TAURI_COALESCE_MAX_BYTES`) and in-flight invokes
    (`TAURI_OUTBOUND_QUEUE_CAPACITY`) are bounded with explicit
    `TauriChannel backpressure:` refusal. `gRPCChannelClient` speaks
    `Vine.RendererService` (`/Call`, `/Notify`, `/Cancel`, `/OpenStream`,
    `/Watch`); it selects `NativeH2` for
    `Node`/`Server`/[`Cocoon`][Cocoon] 🦋/worker-`Node` runtimes and
    `ConnectWeb` for `Browser`/`Tauri` webviews. Endpoint, token, shell and CA
    resolution order is explicit options, [`Mountain`][Mountain] ⛰️-injected
    globals (`__LAND_GRPC_ENDPOINT__`, `__LAND_GRPC_TOKEN__`,
    `__LAND_GRPC_SHELL__`, `__LAND_GRPC_CA__`), `__LAND_HOST__` fields,
    `process.env` (`LAND_MOUNTAIN_GRPC`, `VINE_AUTH_TOKEN`,
    `LAND_MOUNTAIN_GRPC_CA`) and the loopback default; the token travels in the
    `x-vine-auth-token` metadata header. The `__LAND_GRPC_*` globals are frozen
    `__LAND_*` SCREAMING_SNAKE_CASE renderer wire names (`GRPC` uppercase by
    convention), preserved verbatim across Mountain/Sky/Wind. Limits:
    `ConnectWeb` is binary gRPC-Web only; bidirectional `OpenStream` falls back
    to unary `Call` plus `Watch`; `NativeH2` refuses a non-loopback `https://`
    endpoint without `CaPath`; `NativeH2` bounds its `OpenStream` outbound queue
    (pre-connect and connected-stream backpressure) by `gRPC_SINK_CAPACITY`,
    refusing overflow in `Call`/`Notify` with a typed `gRPCError` while `Cancel`
    stays best-effort and connected frames resume FIFO on `drain`; `Watch` has
    no automatic reconnect; the tests are static/fake-transport only, with no
    live server round-trip. `ServerWebSocketClient` carries the `ServerWS`
    renderer over a binary WebSocket to the Node server using the vanilla
    `Protocol` and `IPCClient`; the 13-byte `ProtocolMessage` header and VQL
    payloads stay vanilla.

- **[`Mist`][Mist] 🌫️ WebSocket Peer.**

    `Source/Service/MistWebSocketTransport.ts` is the WebSocket RPC transport to
    the [`Mist`][Mist] 🌫️ peer. `Initialize(port, secret)` connects to
    `ws://127.0.0.1:<port>/?secret=<secret>` with `<secret>` also sent as the
    WebSocket subprotocol; later calls are ignored. `invoke` sends
    `{ id, method, params }` with a 5 s default deadline clamped to 15 s and
    rejects with `MistTimeoutError`; `notify` sends
    `{ id: null, method, params }`. A closed socket drains pending calls and
    reconnects with backoff steps from 100 ms to 5 s; after 30 s of failed
    attempts the transport is marked dead and `ResetTransport()` is the only
    restart path. A malformed reply frame is dropped and warned at most 5 times
    per 10 s; the waiting call still times out rather than failing immediately.

- **Cancellation.**

    `Source/Service/Correlation.ts` mints a `correlationID` for every outbound
    `MountainIPCInvoke` and places it beside `method`/`params`, never inside
    `params`. A caller that walks away (abort signal, cancellation token or
    timeout) sends a `MountainIPCReceiveMessage` envelope with
    `channel: "wind"`, `Kind: "Cancel"`, `Type: "cancel"` and a `Reason`, and is
    rejected with `CancelledError`; an already-cancelled caller sends nothing.
    `EmitCancel` is fire-and-forget.

- **Shim Layer.**

    `Source/Shim/Type.ts` defines the shared contract: `ShimLevel` (`None`,
    `Proxy`, `Replace`, `Own`, `Preempt`), `SwallowAction` (`SWALLOW`,
    `PASSTHROUGH`, `MIXED`, `DISCARD`), `RedirectTarget` ([`Wind`][Wind] 🍃,
    [`Cocoon`][Cocoon] 🦋, [`Mountain`][Mountain] ⛰️, [`Sky`][Sky] 🌌, `None`),
    `SwallowRule`, `SwallowDecision`, `RedirectHandler`, `FlowDirection` and
    `ShimEvent`. `Gate` derives the flags from the build-time
    `__LandTier_Shim__` define when the compiler substituted it, else
    `ShimLevelOf(WindRoute)`, else `None`: `IsEnabled` is `Level !== "None"`,
    `IsProxy` is `Proxy`, `IsReplace` covers `Replace`/`Own`/`Preempt`, `IsOwn`
    covers `Own`/`Preempt`, and `IsPreempt` is `Preempt`. `SwallowMap` evaluates
    the generated `Source/Transport/Generated/SurfaceDescriptor.ts`
    `SwallowPolicy` rows (first match wins; a pattern starting with `^` or
    containing `.*` is a regex, otherwise a prefix) and defaults to
    `PASSTHROUGH`/`None`. `RedirectBus` routes a swallowed event to the first
    matching handler. `IPCInterceptor` wraps `MountainIPCInvoke` when enabled
    and routes `SWALLOW` to [`Wind`][Wind] 🍃/[`Sky`][Sky] 🌌 (through
    `RedirectBus`), [`Mountain`][Mountain] ⛰️ (original invoke),
    [`Cocoon`][Cocoon] 🦋 (`cocoon:request`) or `MIXED`/`DISCARD`/`PASSTHROUGH`.
    `EventInterceptor` registers the service redirects and, at `Own`/`Preempt`,
    replaces `EventTarget.prototype.addEventListener` for event types matched by
    `SwallowMap`. `AsyncProxy` batches zero-delay timers at `IsEnabled`.
    `NetworkProxy` is an inert module: [`Rest`][Rest] ⛱️ owns the telemetry
    endpoint rewrite and the `vscode-file://` polyfill.

    > [!NOTE] `TierShim` defaults to `None` - zero overhead. A `None` build
    > folds `Gate.IsEnabled` to `false` and dead-code-eliminates the shim
    > modules.

- **File System Provider.**

    `Source/FileSystem/` implements the `VS Code`-shaped `FileSystemProvider`
    (`readFile`, `writeFile`, `readdir`, `stat`, `exists`, `delete`, `copy`,
    `move`, `rename`, `mkdir`, `readBinary`, `writeBinary`, `realpath`,
    `renameFileAtomic`, `watch`) against `MountainCommands` (`file:*` commands),
    with `URI`, `FileType`, `FileStat` and `FileSystemProviderError` types and
    guards. `Source/IPC/FileSystemError.ts` classifies [`Mountain`][Mountain] ⛰️
    errors into the `VS Code` `FileSystemProviderError` tokens. Watching
    registers `file:watch` and disposes through `file:unwatch`;
    [`Mountain`][Mountain] ⛰️ emits changes as `sky://vfs/fileChange`.
    `Source/Workbench/` wraps the provider for the browser workbench:
    `WorkbenchIntegration` exposes the provider on
    `window.__MOUNTAIN_FS_PROVIDER__` and the workspace on
    `window.__WORKSPACE_CONTEXT__`.

- **Renderer Registry and Offline Cache.**

    `Source/Service/RendererRegistry.ts` owns one renderer instance per
    `window:<WindowID>` or `host:<HostID>` scope for multi-window (R35) and
    multi-host (R16/R37) routes: a `gRPCChannelClient` for
    `VinegRPC`/`VinegRPCWeb`, otherwise a `TauriMainProcessService`; a headless
    route (R33/R34) refuses to create a renderer.
    `Source/Service/OfflineCache.ts` derives the service-worker cache name
    `land-workbench-<increment>` from `__INCREMENT__` and registers the worker
    for the offline/PWA route (R40).

- **Bridge Registry and Export Dialect.**

    `Source/Registry/Tiles.ts` holds the generated bridge tile rows (`Native`,
    `Relay`, `Discard`, `Upstream`) projected from the common
    `Common::Domain::WindBridge::Tiles` schema rows by Maintain Codegen
    WindBridge into `Source/Registry/Tiles/Generated/WindTiles.ts`, plus the
    `Known` / `Handle` / `Evidence_Of` / `Evidence_Errors` / `Path_Errors`
    registry. `Source/Export.ts` exposes the export dialect and payload
    contracts scanned from source by [`Exchange`][Exchange] 🔁.

- **Install Pipeline.**

    `Source/Function/Install/Function/Install.ts` is the single-flight installer
    used by [`Sky`][Sky] 🌌's wrapper. It resolves
    `MountainGetWorkbenchConfiguration` through `ResolveConfiguration`, installs
    `window.preloadGlobals` and `window.vscode`, sets
    `window.__WIND_PRELOAD_READY__ = true`, and never rejects; a failure calls
    `Fallback()`, which uses an existing bridge on `window` when present or
    installs a minimal shim whose `invoke` rejects with
    `Wind preload fallback: no IPC bridge available`. `ResolveConfiguration`
    reads the served product document, resolves `NativeHostGetEnvironmentPaths`,
    `WindowGetZoom` and `MountainGetWorkbenchConfiguration`, derives the
    workspace from `?folder=`, and resolves NLS and product identity;
    `CreateProcess` turns the host facts into the sandbox `process` surface;
    `PathForFile` installs the `tauri://drag-drop` listener once.

- **Dev Diagnostics.**

    `Source/Service/DisposableLeakTracker.ts` is a port of `VS Code`'s
    `TRACK_DISPOSABLES` tracker. It captures an allocation stack per tracked
    disposable and a 3 s deferred check warns when it was never disposed or
    parented. It is compiled out unless `__TRACK_DISPOSABLES__` is `true`, and
    every export is a strict no-op otherwise.

- **Build Configuration.**

    `Source/prepublishOnly.sh` drives `Rest Compile` in three stages: Stage 1
    compiles `Source/Configuration/**` to `Configuration/`; Stage 2 compiles
    `Source/**` to `Target/` with the defines from the generated `Defines.ts`
    (excluding `node_modules`, `.d.ts`, `/test/` and `Defines.ts`); Stage 3
    emits declarations with `tsc -p tsconfig.json` into `Target/`.
    `Source/Run.sh` re-executes the same compile for the development loop.
    [`Maintain`][Maintain] 💪🏻 owns the build, update and format CLI; builds are
    single-Variant through `Maintain Build --Variant <name>` and
    `Maintain Build --Profile <name>`.

- **Telemetry.**

    Telemetry is `OTLP`-only and dev-opt-in. The shared `.env.Land.Telemetry`
    overlay configures `Pipe` (default `http://127.0.0.1:4318`), `Emit`,
    `Capture`, `Trace` and `Record`; the sample sets `Emit=false`,
    `Capture=false`, an empty `Trace` and `Record=0`. `Record` gates
    [`Mountain`][Mountain] ⛰️'s dev-log file sink, release builds ship with zero
    telemetry, and span timestamps are Unix-epoch nanoseconds. [`Wind`][Wind] 🍃
    contributes renderer `performance.mark()` / `performance.measure()` families
    (`land:config:*`, `land:install:*`, `land:exthost:*`,
    `land:<Tag>:<Message>`) observed by the renderer telemetry bridge.

---

## Core Architecture Principles 🏗️

| Principle                                    | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **VS Code Names the Channels**               | Channel ids come from the generated `Source/IPC/Channel.Table.ts` registry re-exported by `Source/IPC/Channel.ts` (the `TypeScript` mirror of `Element/Common/Configuration/Source/Workbench/IPC/Channel.rs`); the compact `Source/IPC/Channel.Constants.ts` projection carries startup route prefixes and channels; aliases and predicate prefixes come from the generated `Source/IPC/ChannelRouteMap.ts`. Route prefix → tier capability comes from `ChannelRouteTier` in the same generated file. No route is authored in [`Wind`][Wind] 🍃.             |
| **Route Selects the Wire**                   | `SelectTransport(Route)` chooses the renderer: `TauriMainProcessService` for `TauriIPC` or `TauriChannel` with `Workbench=Sky` or for `TauriEvents`, `TauriChannelClient` for vanilla workbench routes, `gRPCChannelClient` for `VinegRPC` / `VinegRPCWeb`, `ServerWebSocketClient` for `ServerWS`, and no [`Wind`][Wind] 🍃 channel bridge for `WebSocketDirect` / `ElectronIPC` / `None`. Every [`Mountain`][Mountain] ⛰️ request crosses one `MountainDispatch` seam: Tauri `MountainIPCInvoke` by default or `Vine.RendererService` for the gRPC routes. |
| **Tier Is Data**                             | `TierIPC` and the per-subsystem `Tier*` values resolve from the generated `Source/Utility/Tier.ts` defaults, `globalThis.__LandTiers` and the `Tier*` keys of the resolved environment. An explicit environment key wins over the injected map, which wins over the generated default. A prefix with no mapping falls back to `TierIPC`.                                                                                                                                                                                                                     |
| **No Silent Drops**                          | Unroutable commands reject with `IPCChannelError`; stub channels warn once; failed [`Cocoon`][Cocoon] 🦋 fallbacks reject with the real error; a cancelled call rejects with `CancelledError`. Nothing returns `undefined` to stand in for a failure that was swallowed.                                                                                                                                                                                                                                                                                     |
| **[`Wind`][Wind] 🍃 Owns the Route Catalog** | `Source/Configuration/Route.ts` and `Source/Configuration/RouteCatalog.ts` are the single Route/Variant reader and the `R1`-`R50` catalog. [`Wind`][Wind] tracks no generated surface tree; [`Sky`][Sky] 🌌 resolves its workbench surface locally.                                                                                                                                                                                                                                                                                                          |
| **Shim Is Off by Default**                   | `TierShim` defaults to `None`; `IPCInterceptor` is a passthrough and the shim modules are dead-code-eliminated when it is.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Quiet Channel Service**                    | `TauriMainProcessService` traces with `performance.mark()` / `performance.measure()` and the buffered `RenderDevLog` sink, never `console.*`. The generated tier reader prints one `[LandFix:Tier]` line.                                                                                                                                                                                                                                                                                                                                                    |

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
    TIER --> STUB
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

| Path                                     | Protocol / Mechanism                                     | Use Case                                                    |
| ---------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------- |
| Workbench 📄 → `Preload` 🍃              | `window.vscode` + `land-preload-ready`                   | Expose the preload globals before the workbench boots       |
| `Preload` 🍃 → [`Mountain`][Mountain] ⛰️ | Tauri `invoke("MountainIPCInvoke")`                      | Channel calls, configuration fetch                          |
| [`Mountain`][Mountain] ⛰️ → Workbench    | Tauri `emit("sky://...")` + `ChannelEventBridge`         | Configuration, extensions, debug and decoration events      |
| Service 🍃 → [`Cocoon`][Cocoon] 🦋       | `cocoon:request` relay (`Node` / `NodeDeferred` tiers)   | Extension-host namespaces and workspace state               |
| Service 🍃 → [`Mist`][Mist] 🌫️           | `MistWebSocketTransport` WebSocket                       | `WebSocket` tier calls to the [`Mist`][Mist] peer           |
| Service 🍃 → [`Vine`][Vine] 🌿           | `gRPCChannelClient` (`Vine.RendererService`)             | `VinegRPC` and `VinegRPCWeb` renderer routes                |
| Workbench 📄 → [`Mountain`][Mountain] ⛰️ | `TauriChannelClient` (`MountainChannelFrame`)            | R5 vanilla workbench IPC binary framing                     |
| Workbench 📄 → Node server 🟢            | `ServerWebSocketClient` (`ServerWS`)                     | `ServerWS` routes where the vanilla workbench owns the wire |
| Service 🍃 → `RenderDevLog`              | Tauri `invoke("RenderDevLog")`, 20 entries per 100 ms    | Dev-log sink for channel and preload diagnostics            |
| Service 🍃 → `Cancel`                    | `invoke("MountainIPCReceiveMessage")` + `Kind: "Cancel"` | Cancel an in-flight request by `correlationID`              |

---

## Key Components 🧩

| Component                          | Path                                                                                                                                                     | Description                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preload                            | `Source/Preload.ts`                                                                                                                                      | Standalone `Tauri` preload: `window.vscode` (`context`, `ipcMessagePort`, `ipcRenderer`, `process`, `webFrame`, `webUtils`), subscription registry, `ipcMessagePort.acquire` handshake, `land-preload-ready`, `preload-shim` skip diagnostic.                                                                                                                                                                  |
| Install                            | `Source/Function/Install/Function/`                                                                                                                      | `Install` single-flight installer, `ResolveConfiguration`, `CreateProcess`, `Fallback`, `PathForFile`.                                                                                                                                                                                                                                                                                                         |
| Route Manifest                     | `Source/Configuration/Route.ts`                                                                                                                          | Single Route/Variant manifest reader and `Route` record.                                                                                                                                                                                                                                                                                                                                                       |
| Route Catalog                      | `Source/Configuration/RouteCatalog.ts`                                                                                                                   | `R1`-`R50` catalog; values under `Source/Configuration/RouteCatalog/Value/RouteCatalog.ts`.                                                                                                                                                                                                                                                                                                                    |
| Transport Selection                | `Source/Configuration/Route/Plan/SelectTransport.ts`, `Source/Configuration/Route/Plan/RendererPlan.ts`                                                  | Renderer transport selection and the `Headless`, `Embedded`, `Remote`, `Offline`, `Windows`, `Workspace` and `Hosts` flags.                                                                                                                                                                                                                                                                                    |
| Defines                            | `Source/Configuration/Defines.ts`                                                                                                                        | Generated define table consumed by the [`Rest`][Rest] ⛱️ compile.                                                                                                                                                                                                                                                                                                                                              |
| tsconfig                           | `Source/Configuration/tsconfig/Target/Compile.json`, `tsconfig.check.json`                                                                               | Compile target and the type-check project used by `pnpm run type-check`.                                                                                                                                                                                                                                                                                                                                       |
| Main Process Service               | `Source/Service/TauriMainProcessService.ts`                                                                                                              | `IMainProcessService`/`IChannel` bridge barrel; `Source/Service/TauriMainProcessService/Service/TauriChannel.ts`, `Source/Service/TauriMainProcessService/Dispatch/TauriMountainDispatch.ts`, `Source/Service/TauriMainProcessService/Tier/_ResolveTierForRoute.ts`; tier gate, stubs, `ChannelEventBridge`, `LocalFileSystemChannel` from `Source/Service/Generated/IPCStat.ts`, `performance.mark()` traces. |
| Correlation                        | `Source/Service/Correlation.ts`                                                                                                                          | Sender half of cancellation: `RequestWithCorrelation`, `Cancel` envelope, `CancelledError`, `CancellationTokenLike`.                                                                                                                                                                                                                                                                                           |
| Disposable Leak Tracker            | `Source/Service/DisposableLeakTracker.ts`                                                                                                                | Dev-only tracker behind `__TRACK_DISPOSABLES__`; 3 s deferred report; strict no-op in production.                                                                                                                                                                                                                                                                                                              |
| Tauri Channel Client               | `Source/Service/TauriChannelClient.ts`                                                                                                                   | R5 `MountainChannelFrame` binary IPC renderer; vanilla `IPCClient`/`ChannelClient` frames, no Wind-private framing.                                                                                                                                                                                                                                                                                            |
| gRPC Channel Client                | `Source/Service/gRPCChannelClient.ts`                                                                                                                    | `Vine.RendererService` gRPC renderer (`NativeH2` / `ConnectWeb`); loopback endpoint, token, optional TLS.                                                                                                                                                                                                                                                                                                      |
| Server WebSocket Client            | `Source/Service/ServerWebSocketClient.ts`                                                                                                                | `ServerWS` renderer over the vanilla IPC net wire; 13-byte `ProtocolMessage` header and VQL payloads.                                                                                                                                                                                                                                                                                                          |
| [`Mist`][Mist] 🌫️ Transport        | `Source/Service/MistWebSocketTransport.ts`                                                                                                               | [`Mist`][Mist] WebSocket RPC transport: secret auth, backoff 100 ms → 5 s, dead after 30 s, 5 s/15 s deadlines, `MistTimeoutError`.                                                                                                                                                                                                                                                                            |
| Renderer Registry                  | `Source/Service/RendererRegistry.ts`                                                                                                                     | Per-window and per-host renderer instances.                                                                                                                                                                                                                                                                                                                                                                    |
| Offline Cache                      | `Source/Service/OfflineCache.ts`                                                                                                                         | `__INCREMENT__` cache naming and service-worker registration.                                                                                                                                                                                                                                                                                                                                                  |
| Transport Codec                    | `Source/Transport/Codec.ts`                                                                                                                              | Proto3 wire codec and gRPC framing.                                                                                                                                                                                                                                                                                                                                                                            |
| [`Mountain`][Mountain] ⛰️ Dispatch | `Source/Transport/MountainDispatch.ts`                                                                                                                   | `MountainDispatch` request seam.                                                                                                                                                                                                                                                                                                                                                                               |
| IPC Stat                           | `Source/Service/Generated/IPCStat.ts`                                                                                                                    | Generated `FileStat` and `LocalFileSystemChannel`; owned by [`Maintain`][Maintain] 💪🏻 `CodegenContract::Contract` (`Element/Wind/Source/Service/Generated/` consumer mirror, gitignored) and gated by `Maintain Codegen --Check Contract` / [`Maintain`][Maintain] Gate `CodegenCheck`.                                                                                                                        |
| Channel Registry                   | `Source/IPC/Channel.ts`, `Source/IPC/Channel.Constants.ts`, `Source/IPC/Channel.Table.ts`, `Source/IPC/ChannelRoute.ts`, `Source/IPC/ChannelRouteMap.ts` | Channel ids, route resolution, generated alias, predicate and tier tables; the compact startup projection and lazy full table are re-exported by the barrel.                                                                                                                                                                                                                                                   |
| Channel Refusal                    | `Source/IPC/Channel.ts`, `Source/IPC/ChannelRoute.ts`                                                                                                    | No stub table: every channel routes to [`Mountain`][Mountain] ⛰️/[`Cocoon`][Cocoon] 🦋; an unhandled channel rejects with `PromiseError` `202` `__IPC_ERROR__`.                                                                                                                                                                                                                                                |
| Channel Events                     | `Source/IPC/ChannelEvent.ts`, `Source/IPC/SkyEvent.ts`, `Source/IPC/Generated/ChannelEvent.ts`                                                           | Channel event → `sky://` name plus optional payload `Map`; shared with [`Rest`][Rest] ⛱️'s `IPCRenderer` polyfill.                                                                                                                                                                                                                                                                                             |
| File System                        | `Source/FileSystem/Error/`, `Source/FileSystem/Implementation/`, `Source/FileSystem/Interface/`, `Source/FileSystem/Type/`                               | `FileSystemProvider`, `MountainCommands`, `URI`, `FileStat`, `FileSystemProviderError`.                                                                                                                                                                                                                                                                                                                        |
| Workbench                          | `Source/Workbench/`                                                                                                                                      | `WorkbenchIntegrationService` interface, implementation and types.                                                                                                                                                                                                                                                                                                                                             |
| Shim                               | `Source/Shim/`                                                                                                                                           | `AsyncProxy`, `EventInterceptor`, `Gate`, `IPCInterceptor`, `NetworkProxy`, `QuickInputRedirect`, `RedirectBus`, `ServiceRedirects`, `SwallowMap`, `Type`.                                                                                                                                                                                                                                                     |
| Registry                           | `Source/Registry/Tiles.ts`                                                                                                                               | Generated bridge tile rows (`Native`, `Relay`, `Discard`, `Upstream`) projected from the common `WindBridge` schema, and the `Known` / `Handle` / `Evidence_Of` / `Evidence_Errors` / `Path_Errors` registry.                                                                                                                                                                                                  |
| Export                             | `Source/Export.ts`                                                                                                                                       | Export dialect and payload contracts scanned from source by [`Exchange`][Exchange] 🔁.                                                                                                                                                                                                                                                                                                                         |
| Tier                               | `Source/Utility/Tier.ts`                                                                                                                                 | Generated tier defaults and reader.                                                                                                                                                                                                                                                                                                                                                                            |
| Types                              | `Source/Types/`                                                                                                                                          | `IPCMessage`, `IPCRendererEvent`; sandbox interfaces (`ISandboxConfiguration`, `SandboxGlobals`, `SandboxContext`, `SandboxNodeProcess`, `IPCMessagePort`, `IPCRenderer`, `ProcessEnvironment`, `WebFrame`, `WebUtils`); `ConfigurationNotReadyError`, `SandboxNotReadyError`, `IPCChannelError`.                                                                                                              |
| Model                              | `Model/Services.md`, `Model/Channels.md`, `Model/Changes.md`                                                                                             | Generated inventories of services, channels and changes.                                                                                                                                                                                                                                                                                                                                                       |
| Test                               | `Test/`, `vitest.config.ts`                                                                                                                              | Vitest suite with `__DEV__=true`, `__TRACK_DISPOSABLES__=true`, `__INCREMENT__="test"`, including disposable leak tracker assertions.                                                                                                                                                                                                                                                                          |
| Traces                             | `Dockerfile`, `docker-compose.yml`                                                                                                                       | `node:22-alpine` container running `Target/Preload.js` beside Jaeger (OTLP `4318`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`).                                                                                                                                                                                                                                                                                      |

---

## Project Structure 🗺️

```text
Wind/
├── Configuration/                  # Compiled configuration (Rest Compile stage 1)
├── Documentation/
│   ├── GitHub/                     # README.md, Architecture.md, DeepDive.md
│   ├── Rust/
│   └── VSCodeIntegration.md
├── Model/                          # Services.md, Channels.md, Changes.md
├── Source/
│   ├── Configuration/
│   │   ├── Defines.ts
│   │   ├── Route.ts                # Single reader of the Route/Variant manifest
│   │   ├── RouteCatalog.ts         # R1-R50 route catalog
│   │   ├── Route/                  # Contract/, Dimension/, Plan/, Query/, Resolve/, Validate/, Value/
│   │   ├── RouteCatalog/           # Type/, Value/RouteCatalog.ts
│   │   └── tsconfig/Target/Compile.json
│   ├── Export.ts
│   ├── Export/                     # DIALECT.ts, EXPORTS.ts
│   ├── FileSystem/
│   │   ├── Error/                  # FileSystemProviderError.ts
│   │   ├── Implementation/         # FileSystemProviderImplementation.ts, MountainCommands.ts
│   │   ├── Interface/              # FileSystemProvider.ts
│   │   ├── Type/                   # URI.ts, FileType.ts, FileSystemType.ts
│   │   └── README.md
│   ├── Function/Install/Function/  # Install.ts, ResolveConfiguration.ts, CreateProcess.ts, Fallback.ts, PathForFile.ts
│   ├── IPC/                        # Channel.ts, Channel.Constants.ts, Channel.Table.ts, ChannelEvent.ts, ChannelRoute.ts, ChannelRouteMap.ts,
│   │                               # SkyEvent.ts, FileSystemError.ts
│   │                               # Generated/ChannelEvent.ts
│   ├── Registry/                   # Tiles.ts and Tiles/
│   ├── Service/
│   │   ├── Generated/IPCStat.ts
│   │   ├── Correlation.ts
│   │   ├── DisposableLeakTracker.ts
│   │   ├── gRPCChannelClient.ts
│   │   ├── MistWebSocketTransport.ts
│   │   ├── OfflineCache.ts
│   │   ├── RendererRegistry.ts
│   │   ├── ServerWebSocketClient.ts
│   │   ├── TauriChannelClient.ts
│   │   └── TauriMainProcessService.ts
│   │       # Service/, Dispatch/, Tier/, Trace/, Channel/, Type/
│   ├── Shim/                       # AsyncProxy.ts, EventInterceptor.ts, Gate.ts, IPCInterceptor.ts,
│   │                               # NetworkProxy.ts, QuickInputRedirect.ts, RedirectBus.ts, ServiceRedirects.ts,
│   │                               # SwallowMap.ts, Type.ts
│   ├── Transport/                  # Codec.ts, MountainDispatch.ts, Generated/SurfaceDescriptor.ts
│   ├── Types/
│   │   ├── Error/                  # ConfigurationNotReadyError.ts, SandboxNotReadyError.ts, IPCChannelError.ts
│   │   ├── Interface/              # ISandboxConfiguration.ts, SandboxGlobals.ts, SandboxContext.ts,
│   │   │                           # SandboxNodeProcess.ts, IPCMessagePort.ts, IPCRenderer.ts,
│   │   │                           # ProcessEnvironment.ts, WebFrame.ts, WebUtils.ts
│   │   └── Type/                   # IPCMessage.ts, IPCRendererEvent.ts
│   ├── Utility/                    # Tier.ts
│   ├── Workbench/                  # Implementation/, Interface/, Type/, index.ts
│   ├── Preload.ts
│   ├── Run.sh                     # Dev-loop wrapper for prepublishOnly.sh
│   └── prepublishOnly.sh          # Rest Compile build
├── Test/                           # Vitest suites under Test/**/*.test.ts
├── Dockerfile
├── docker-compose.yml
├── vitest.config.ts
├── tsconfig.json
├── tsconfig.check.json
└── package.json
```

---

## In the Land Project 🔌

[**Wind**][Wind] 🍃 is the renderer-side bridge of the [**Land**][Land] 🏞️ Code
Editor. It is the layer between [**Sky**][Sky] 🌌 (the workbench UI) and
[**Mountain**][Mountain] ⛰️ (the `Rust` main process), and it is what makes the
compiled `VS Code` workbench believe it is running on `Electron`'s
`IMainProcessService`.

[**Wind**][Wind] 🍃 sits alongside [**Rest**][Rest] ⛱️ (the bundler and the
`VS Code` type source), [**Common**][Common] 🧑🏻‍🏭 (the shared `Channel` registry),
[**Cocoon**][Cocoon] 🦋 (the extension host), [**Sky**][Sky] 🌌 (the workbench
UI), [**Worker**][Worker] 🍩 (the service worker), [**Mist**][Mist] 🌫️ (the
WebSocket peer) and [**Vine**][Vine] 🌿 (the gRPC protocol layer).

### Integration 🔗

| Consumer                    | How [`Wind`][Wind] 🍃 is Used                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**Mountain**][Mountain] ⛰️ | Serves `MountainIPCInvoke` and `MountainIPCReceiveMessage`, answers `MountainChannelFrame` for R5 routes, relays `cocoon:request`, and dispatches the routed channels through `WindServiceHandlers`.                                                                                                                                                                                      |
| [**Cocoon**][Cocoon] 🦋     | Reached through [`Mountain`][Mountain] ⛰️'s `cocoon:request` relay (`Node` / `NodeDeferred` tiers).                                                                                                                                                                                                                                                                                       |
| [**Sky**][Sky] 🌌           | Consumes [`Wind`][Wind] 🍃's built `Target/` output, imports `WindRoute` from `@codeeditorland/wind/Target/Configuration/Route.js`, the `Channel` and `SkyEvent` registries and the `gRPCChannelClient` through `@codeeditorland/wind`, and mirrors `Correlation`'s wire constants.                                                                                                       |
| [**Common**][Common] 🧑🏻‍🏭     | Owns the `Channel` and `SkyEvent` registries (`Element/Common/Configuration/Source/Workbench/IPC/Channel.rs`, `SkyEvent.rs`) that `Source/IPC/Channel.Table.ts` (re-exported by `Channel.ts`) and `Source/IPC/SkyEvent.ts` mirror, plus the route aliases, predicate prefixes and tier capability rows.                                                                                   |
| [**Rest**][Rest] ⛱️         | Supplies the compiled `VS Code` tree and the shared build pipeline; [`Wind`][Wind] 🍃 imports `URI` from `@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/base/common/uri.js` and dynamically imports the vanilla `IPCClient`, `VSBuffer`, `Protocol` and `Client`; [`Rest`][Rest] owns the `IPCRenderer` polyfill, the telemetry endpoint rewrite and the `vscode-file://` polyfill. |
| [**Worker**][Worker] 🍩     | Caches the `/Static/Application/*` assets that carry the preload and workbench bundles into the page.                                                                                                                                                                                                                                                                                     |
| [**Mist**][Mist] 🌫️         | WebSocket peer reached through `MistWebSocketTransport` when the route prefix tier is `WebSocket` and `TierWebSocket` is not `Disabled`.                                                                                                                                                                                                                                                  |
| [**Vine**][Vine] 🌿         | gRPC server answering `Vine.RendererService` for `VinegRPC` and `VinegRPCWeb` routes; loopback endpoint, `x-vine-auth-token`, optional TLS.                                                                                                                                                                                                                                               |
| **Tauri** ⚙️                | Host: provides `@tauri-apps/api` `invoke`/`emit`/`listen` and `window.__TAURI__`; `window.vscode` is installed only when `IsTauri` is true.                                                                                                                                                                                                                                               |

---

## Getting Started 🚀

### Prerequisites 📦

- **Node.js** 22 or later (the container image is `node:22-alpine`)
- **pnpm** (the workspace package manager)
- A `Tauri` v2 host with `window.__TAURI__` defined - a plain browser never
  installs `window.vscode`
- [**Mountain**][Mountain] ⛰️ running with handlers for the routed channels and
  the `cocoon:request` relay
- [**Mist**][Mist] 🌫️ for `WebSocket`-tier routes and [**Vine**][Vine] 🌿 for
  `VinegRPC` / `VinegRPCWeb` routes

### Build 📦

```bash
cd Element/Wind
pnpm install
pnpm run prepublishOnly   # production build via Source/prepublishOnly.sh
```

Development builds run `pnpm run Run`, which re-executes
`Source/prepublishOnly.sh` through `Source/Run.sh`. `Source/prepublishOnly.sh`
drives `Rest Compile` in three stages: `Source/Configuration/**` to
`Configuration/`, `Source/**` to `Target/` (excluding `node_modules`, `.d.ts`,
`/test/` and `Defines.ts`), then declarations with `tsc -p tsconfig.json` into
`Target/`. The script requires the `Source/Service/Generated/IPCStat.ts` intake;
when it is missing, run `cargo run -p Maintain -- Codegen Contract`.
[`Maintain`][Maintain] 💪🏻 owns the build, update and format CLI; builds are
single-Variant through `Maintain Build --Variant <name>` and
`Maintain Build --Profile <name>`.

> [!IMPORTANT] `Configuration/` and `Target/` are build output, not source. Do
> not hand-edit `Target/`; rebuild it with `pnpm run prepublishOnly` (or
> `pnpm run Run`), then run `pnpm run test` and `pnpm run type-check` before
> packaging.

### Test 🧪

```bash
cd Element/Wind

# Vitest suite: Test/**/*.test.ts
pnpm run test

# Type-check against tsconfig.check.json
pnpm run type-check
```

`vitest.config.ts` bakes `__DEV__=true`, `__TRACK_DISPOSABLES__=true` and
`__INCREMENT__="test"`, includes `Test/**/*.test.ts` and pins the transform
tsconfig to `tsconfig.check.json`, so the dev-only tracker is live under test
and dead in the production bundle. `Test/RouteFamilies.test.ts` proves the
`R1`-`R50` catalog is unique and complete; `Test/RouteParity.test.ts` checks
Wind's profiles/overlays/presets against the Common `Domain/Route` tables and
the Mountain `Route/Resolution/Validate.rs` vocabulary; `Test/Boundary.test.ts`
and `Test/Tiles.test.ts` gate the product-plane boundary and bridge tile
registry.

### Tier Configuration 📟

`TierIPC` picks the default tier and `Tier*` overrides one subsystem. The
resolved route tiers are built by `TiersOf(Env)` in
`Source/Configuration/Route/Resolve/TiersOf.ts`: it starts from the generated
`Source/Utility/Tier.ts` defaults, overlays `globalThis.__LandTiers`, then
overlays the explicit `Tier*` keys from the resolved environment, so an explicit
environment key wins over the injected map, which wins over the generated
default. `TierOf(Route, Name)` returns one tier value from the route record.
`TierExtensionHost` follows the route (`Disabled` when `ExtensionHost=None`,
`Process` otherwise) unless set explicitly. `ShimLevelOf(Route)` resolves the
build-time `__LandTier_Shim__` define, then `Route.Tiers["Shim"]`, then `None`.

| Tier key               | Default                   | Allowed values                                           |
| ---------------------- | ------------------------- | -------------------------------------------------------- |
| `TierIPC`              | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `NodeDeferred`, `Node`           |
| `TierTerminal`         | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierSCM`              | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierDebug`            | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierLanguageFeatures` | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierSearch`           | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierOutputChannel`    | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierNativeHost`       | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierTreeView`         | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierStorage`          | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierModel`            | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierEncryption`       | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain], `Node`                           |
| `TierTasks`            | `Node`                    | [`Mountain`][Mountain] ⛰️, `Node`, `WebSocket`           |
| `TierAuth`             | [`Mountain`][Mountain] ⛰️ | [`Mountain`][Mountain] ⛰️, `Node`, `WebSocket`           |
| `TierWebSocket`        | `Disabled`                | `Disabled`, [`Mountain`][Mountain] ⛰️, [`Mist`][Mist] 🌫️ |
| `TierExtensionHost`    | `Process`                 | `Process`, `Disabled`                                    |
| `TierShim`             | `None`                    | `None`, `Proxy`, `Replace`, `Own`, `Preempt`             |

```bash
TierIPC=Mountain        # Mountain (default) | NodeDeferred | Node
TierTerminal=Node
TierTasks=Node          # Tasks defaults to Node
TierAuth=Mountain        # Auth defaults to Mountain (native Authentication::ContractAuthentication)
TierWebSocket=Disabled  # Disabled (default) | Mountain | Mist
TierExtensionHost=Process
TierShim=None           # None (default) | Proxy | Replace | Own | Preempt
```

```ts
// Runtime injection - merged over generated defaults; an explicit Tier* env key wins
globalThis.__LandTiers = { TierIPC: "NodeDeferred", TierTerminal: "Node" };
```

Per-subsystem keys: `TierTerminal`, `TierSCM`, `TierDebug`,
`TierLanguageFeatures`, `TierSearch`, `TierOutputChannel`, `TierNativeHost`,
`TierTreeView`, `TierStorage`, `TierModel`, `TierTasks`, `TierAuth`,
`TierWebSocket`, `TierEncryption`, `TierExtensionHost` and `TierShim`.

### Wire Format 📋

A channel call is the `MountainIPCInvoke` command; `correlationID` rides beside
`method` and `params`, never inside `params`:

```jsonc
// invoke args of the Tauri command `MountainIPCInvoke`
{ "method": "search:findInFiles", "params": [ ... ], "correlationID": "wind-1a2b3c4d-17" }
```

A cancellation is a `MountainIPCReceiveMessage` envelope:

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

Waiting for the preload from workbench code:

```ts
await new Promise<void>((Resolve) => {
	if ((window as any).vscode) return Resolve();

	window.addEventListener("land-preload-ready", () => Resolve(), {
		once: true,
	});
});
```

### Key Dependencies 🧩

| Package                | Version   | Purpose                                                              |
| ---------------------- | --------- | -------------------------------------------------------------------- |
| `@codeeditorland/rest` | `0.0.1`   | Compiled `VS Code` `ipc`/`event` types and the shared build pipeline |
| `@tauri-apps/api`      | `2.13.0`  | `Tauri` JS bridge: `invoke`, `emit`, `listen`                        |
| `typescript`           | `7.1.2`   | `TypeScript` compilation                                             |
| `@types/node`          | `26.6.12` | `Node` type definitions for the build scripts                        |
| `vitest`               | `5.1.2`   | Test runner for the `Test/**/*.test.ts` suite                        |

---

## Security 🔒

- **`window.vscode` is installed only under `Tauri`.** `Source/Preload.ts`
  checks `IsTauri` (`window.__TAURI__` defined) before touching `window`; a
  non-`Tauri` host records a `preload-shim` skip diagnostic and installs
  nothing. `Source/Function/Install/Function/Install.ts` only runs when `window`
  exists and resolves configuration; `Fallback()` installs a minimal shim whose
  `invoke` rejects with `Wind preload fallback: no IPC bridge available`.
- **No channel reaches an undeclared command.** `ResolveRoute` returns `null`
  when no prefix in the generated `Channel` registry owns the id, and
  `TauriChannel` throws `IPCChannelError` when no route or dispatch is
  available. Every channel is served by a [`Mountain`][Mountain] ⛰️ handler or
  [`Cocoon`][Cocoon] 🦋 fallback; an unhandled channel rejects with a
  `PromiseError` carrying the `202` `__IPC_ERROR__` sentinel.
- **The correlation id never enters `params`.** It is a sibling of `method` and
  `params`, so a handler that reads the positional argument array never sees it.
  The cancel envelope is a separate `MountainIPCReceiveMessage` command scoped
  by `(channel, correlationID)`.
- **WebSocket authentication is explicit.** `MistWebSocketTransport` sends the
  secret as both `?secret=` and the WebSocket subprotocol, enforces a 5 s
  default deadline with a 15 s ceiling, reconnects with exponential backoff (100
  ms → 5 s, dead after 30 s), and rate-limits malformed-reply warnings to 5 per
  10 s. `ServerWS` fails loudly on an unavailable WebSocket or a closed
  connection. [`Vine`][Vine] 🌿 gRPC uses the `x-vine-auth-token` metadata
  header, a loopback default endpoint and optional TLS; a non-loopback
  `https://` endpoint without `CaPath` is refused before connect.
- **The shim is off by default.** `TierShim` defaults to `None`. `ShimLevel`
  (`None`, `Proxy`, `Replace`, `Own`, `Preempt`) is a build-time value, and a
  `None` build folds `Gate.IsEnabled` to `false` and dead-code-eliminates the
  shim modules.
- **Dev-only diagnostics stay out of production.** `DisposableLeakTracker` is a
  strict no-op unless `__TRACK_DISPOSABLES__` is baked in as `true`, and the
  `RenderDevLog` sink is fire-and-forget with a 20-entry cap per 100 ms window.
- **Telemetry is opt-in.** Telemetry is `OTLP`-only and dev-opt-in; release
  builds ship with zero telemetry. The shared `.env.Land.Telemetry` overlay sets
  `Emit=false`, `Capture=false`, an empty `Trace` and `Record=0`.
- **Filesystem paths are only disclosed for dropped files.**
  `webUtils.getPathForFile` returns the host path recorded from Tauri's
  `tauri://drag-drop` event when its basename matches `file.name`; a file from
  any other source keeps the browser pseudo-path (`file://<name>`). Matching is
  basename-only, and a file chosen through an `<input type="file">` has no
  recorded host path.
- **Report a vulnerability** through the
  [Security Policy](https://github.com/CodeEditorLand/Wind/security/policy).

---

## Compatibility 🔌

[`Wind`][Wind] 🍃 is designed to be compatible with:

| Target                      | Integration                                                                                                                                                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**Mountain**][Mountain] ⛰️ | Serves `MountainIPCInvoke` and `MountainIPCReceiveMessage`, answers `MountainChannelFrame` for R5 routes, relays `cocoon:request`, and dispatches the routed channels through `WindServiceHandlers`.                                                |
| [**Cocoon**][Cocoon] 🦋     | Extension host reached through [`Mountain`][Mountain] ⛰️'s `cocoon:request` relay (`Node` / `NodeDeferred` tiers).                                                                                                                                  |
| [**Sky**][Sky] 🌌           | Workbench UI that consumes [`Wind`][Wind] 🍃's `Target/` output, `WindRoute`, the `Channel` and `SkyEvent` registries and the `gRPCChannelClient` through `@codeeditorland/wind`.                                                                   |
| [**Common**][Common] 🧑🏻‍🏭     | Supplies the `Channel` and `SkyEvent` registries, route aliases, predicate prefixes and tier capability rows the generated tables mirror.                                                                                                           |
| [**Rest**][Rest] ⛱️         | Provides the compiled `VS Code` tree and build pipeline; [`Wind`][Wind] 🍃 imports `URI` and the vanilla IPC modules from [`Rest`][Rest]; [`Rest`][Rest] owns the `IPCRenderer` polyfill, telemetry endpoint rewrite and `vscode-file://` polyfill. |
| [**Mist**][Mist] 🌫️         | WebSocket peer reached through `MistWebSocketTransport` when the route prefix tier is `WebSocket` and `TierWebSocket` is not `Disabled`.                                                                                                            |
| [**Vine**][Vine] 🌿         | gRPC server answering `Vine.RendererService` for `VinegRPC` and `VinegRPCWeb` routes; loopback endpoint, `x-vine-auth-token`, optional TLS.                                                                                                         |
| **Tauri** ⚙️                | Host runtime (`@tauri-apps/api` v2.13.0); `window.vscode` is installed only when `IsTauri` is true.                                                                                                                                                 |

---

## API Reference 📖

- [Wind Documentation](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/README.md) -
  complete documentation index
- [Architecture](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/Architecture.md) -
  layer diagram, module map and build details
- [Deep Dive](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/DeepDive.md) -
  component-level detail for preload, transport, routing, tiers and the shim
- [Model/Services](https://github.com/CodeEditorLand/Wind/tree/Current/Model/Services.md) -
  generated service inventory
- [Model/Channels](https://github.com/CodeEditorLand/Wind/tree/Current/Model/Channels.md) -
  generated channel and service inventory
- [Model/Changes](https://github.com/CodeEditorLand/Wind/tree/Current/Model/Changes.md) -
  change record
- [FileSystem](https://github.com/CodeEditorLand/Wind/tree/Current/Source/FileSystem/README.md) -
  the `FileSystemProvider` surface and `MountainCommands`
- [VSCode Integration](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/VSCodeIntegration.md) -
  running the native workbench inside `Tauri` through [`Wind`][Wind] 🍃
- [Polyfills](https://github.com/CodeEditorLand/Land/tree/Current/Documentation/GitHub/Polyfills.md) -
  `Source/Preload.ts` and `Source/Function/Install/Function/Install.ts` surface
  details

---

## Related Documentation 📖

- [Land Documentation](https://github.com/CodeEditorLand/Land/tree/Current/Documentation/GitHub/README.md) -
  complete documentation index
- [CHANGELOG](https://github.com/CodeEditorLand/Wind/tree/Current/CHANGELOG.md) -
  release notes
- [**Rest**][Rest] ⛱️ - bundler and `VS Code` type source -
  [GitHub](https://github.com/CodeEditorLand/Rest)
- [**Common**][Common] 🧑🏻‍🏭 - shared abstract foundation and `Channel` registry -
  [GitHub](https://github.com/CodeEditorLand/Common)
- [**Mountain**][Mountain] ⛰️ - main application process -
  [GitHub](https://github.com/CodeEditorLand/Mountain)
- [**Cocoon**][Cocoon] 🦋 - extension host -
  [GitHub](https://github.com/CodeEditorLand/Cocoon)
- [**Sky**][Sky] 🌌 - workbench UI layer -
  [GitHub](https://github.com/CodeEditorLand/Sky)
- [**Worker**][Worker] 🍩 - service worker -
  [GitHub](https://github.com/CodeEditorLand/Worker)
- [**Mist**][Mist] 🌫️ - WebSocket peer -
  [GitHub](https://github.com/CodeEditorLand/Mist)
- [**Vine**][Vine] 🌿 - gRPC protocol layer -
  [GitHub](https://github.com/CodeEditorLand/Vine)

---

## License ⚖️

This project is released into the public domain under the **Creative Commons CC0
Universal** license. You are free to use, modify, distribute, and build upon
this work for any purpose, without any restrictions. For the full legal text,
see the [`LICENSE`](https://github.com/CodeEditorLand/Wind/tree/Current/LICENSE)
file.

---

## Changelog 📜

Stay updated with our progress! See
[`CHANGELOG.md`](https://github.com/CodeEditorLand/Wind/tree/Current/CHANGELOG.md)
for the change record.

---

## Funding & Acknowledgements 🙏🏻

[**Land**][Land] 🏞️ is proud to be an open-source endeavor. Our journey is
significantly supported by the organizations and projects that believe in the
future of open-source software.

This project is funded through
[NGI0 Commons Fund](https://NLnet.NL/commonsfund), a fund established by
[NLnet](https://NLnet.NL) with financial support from the European Commission's
[Next Generation Internet](https://ngi.eu) program. Learn more at the
[NLnet project page](https://NLnet.NL/project/Land).

<table>
	<thead>
		<tr>
			<th align="left">
				<strong>
					Land
				</strong>
			</th>
			<th align="left">
				<strong>
					PlayForm
				</strong>
			</th>
			<th align="left">
				<strong>
					NLnet
				</strong>
			</th>
			<th align="left">
				<strong>
					NGI0 Commons Fund
				</strong>
			</th>
		</tr>
	</thead>
	<tbody>
		<tr>
			<td align="left" valign="middle">
				<a href="https://editor.land">
					<img width="60" src="https://raw.githubusercontent.com/CodeEditorLand/Asset/refs/heads/Current/Logo/Land.svg" alt="Land" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://PlayForm.Cloud">
					<img width="76" src="https://raw.githubusercontent.com/PlayForm/Asset/refs/heads/Current/Logo/PlayForm.svg" alt="PlayForm" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://NLnet.NL">
					<img width="240" src="https://NLnet.NL/logo/banner.svg" alt="NLnet" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://NLnet.NL/commonsfund">
					<img width="240" src="https://NLnet.NL/image/logos/NGI0CommonsFund_tag_black_mono.svg" alt="NGI0 Commons Fund" />
				</a>
			</td>
		</tr>
	</tbody>
</table>

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Wind) |
[Report an Issue](https://github.com/CodeEditorLand/Wind/issues)

---

## Reference Links 🔗

[Air]: https://github.com/CodeEditorLand/Air
[Cache]: https://github.com/CodeEditorLand/Cache
[Cocoon]: https://github.com/CodeEditorLand/Cocoon
[Common]: https://github.com/CodeEditorLand/Common
[Echo]: https://github.com/CodeEditorLand/Echo
[Editor]: https://github.com/DependencyCodeEditorLand/Editor
[Exchange]: https://github.com/CodeEditorLand/Exchange
[Grove]: https://github.com/CodeEditorLand/Grove
[Land]: https://github.com/CodeEditorLand/Land
[Maintain]: https://github.com/CodeEditorLand/Maintain
[Mist]: https://github.com/CodeEditorLand/Mist
[Mountain]: https://github.com/CodeEditorLand/Mountain
[Rest]: https://github.com/CodeEditorLand/Rest
[SideCar]: https://github.com/CodeEditorLand/SideCar
[Sky]: https://github.com/CodeEditorLand/Sky
[Vine]: https://github.com/CodeEditorLand/Vine
[Water]: https://github.com/CodeEditorLand/Water
[Wind]: https://github.com/CodeEditorLand/Wind
[Worker]: https://github.com/CodeEditorLand/Worker
