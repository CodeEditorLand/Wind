# **Wind**

**Plane: Product** \ **Owner:** `Wind` \ **Standard:** `Wind-Bridge` - consumes
observed/classified `RouteState` rows and generated contracts; never reads
`Research/Keys`, driver crates or `Research/` artifacts; boundary audited by
`Maintain::Boundary` (`MaintainBoundary` / `ElementBoundary` gates) and the
local gates `Test/Boundary.test.ts` (10), `Test/RouteState.test.ts` (6),
`Test/Tiles.test.ts` (5), `Test/Bridge.test.ts` (10),
`Test/MainProcessService.test.ts` (6), `Test/Preload.test.ts` (6),
`Test/Install.test.ts` (5), `Test/FileSystem.test.ts` (6),
`Test/Workbench.test.ts` (7), `Test/MistTransport.test.ts` (8),
`Test/Shim.test.ts` (4), `Test/ShimInterceptors.test.ts` (5),
`Test/ESBuildConfig.test.ts` (4), `Test/ESBuildEntry.test.ts` (4),
`Test/Types.test.ts` (4), `Test/Tier.test.ts` (5),
`Test/ResolveConfiguration.test.ts` (3), `Test/Consumers.test.ts` (3),
`Test/Route.test.ts` (10), `Test/TauriChannelClient.test.ts` (3),
`Test/RouteFamilies.test.ts` (10), `Test/RouteParity.test.ts` (5),
`Test/ServerWebSocketClient.test.ts` (4), `Test/WebSocketTier.test.ts` (4),
`Test/EmbeddedAssets.test.ts` (2), `Test/OfflineCache.test.ts` (4),
`Test/RendererRegistry.test.ts` (5), `Test/GeneratedSurface.test.ts` (7) and
`Test/DisposableLeakTracker.test.ts` (5).

<table>
	<tr>
		<td>
			<a href="https://GitHub.Com/CodeEditorLand/Wind" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Wind?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Wind?label=Update&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/last-commit/CodeEditorLand/Wind?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Update" title="Update" />
				</picture>
			</a>
			<br />
			<a href="https://GitHub.Com/CodeEditorLand/Wind" target="_blank">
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
			<a href="https://GitHub.Com/CodeEditorLand/Wind" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Wind/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Wind/total?label=Download&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/downloads/CodeEditorLand/Wind/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Download" title="Download" />
				</picture>
			</a>
		</td>
	</tr>
</table>

The `Electron` → `Tauri` Compatibility Layer for `Land` 🍃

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

## Overview 📋

**Wind** is the renderer-side `Electron` → `Tauri` compatibility layer of the
**Land** Code Editor. It supplies the surface the compiled `VS Code` workbench
assumes it is running against, and translates that surface onto `Tauri`:

- **Preload** - installs `window.vscode` (`context`, `ipcMessagePort`,
  `ipcRenderer`, `process`, `webFrame`, `webUtils`) when the host is `Tauri`,
  answers the extension-host `ipcMessagePort.acquire` handshake, and dispatches
  `land-preload-ready`.
- **Transport** - `TauriMainProcessService` implements `IMainProcessService` and
  `IChannel` over the `MountainIPCInvoke` Tauri command, and maps channel
  subscriptions onto `sky://` Tauri events through `ChannelEventBridge`.
- **Routing** - `ResolveRoute` maps a channel id to the wire prefix declared by
  the generated `Channel` registry; `TierIPC` and the per-subsystem `Tier*`
  settings decide whether a prefix is served by `Mountain`, by `Cocoon` through
  Mountain's `cocoon:request` relay (`Node` / `NodeDeferred`), or by a
  `WebSocket` peer.
- **Shim** - optional interception (`SwallowMap`, `RedirectBus`,
  `IPCInterceptor`, `EventInterceptor`, `NetworkProxy`, `AsyncProxy`) gated
  behind `TierShim`, which defaults to `None`.

**Wind is engineered to:**

- **Refuse rather than guess.** A channel with no declared wire prefix is a miss
  (`ResolveRoute` returns `null`), a channel Mountain does not implement yet is
  answered by `StubChannels` with a warn-once, and a cancelled call is rejected
  with `CancelledError` instead of resolving with whatever the backend later
  returns.
- **Keep the wire data-driven.** Channel ids, wire prefixes, route aliases and
  event bridges are tables generated from `Element/Common`'s `Channel` registry
    - no routing data is authored in `TauriMainProcessService`.
- **Make the tier a deployment decision.** `TierIPC` and `Tier*` are read from
  `import.meta.env` first and `globalThis.__LandTiers` second, so the same
  bundle can send a subsystem to `Mountain` or `Node` without a code change.
- **Keep the shim out of production.** `TierShim` defaults to `None`; the
  interceptor wrapper is dead-code-eliminated when it is.
- **Never log from a service.** `TauriMainProcessService` emits
  `performance.mark()` traces and a buffered `RenderDevLog` sink instead of
  `console.*`.

---

## Key Features 💧

**`Preload` Surface** - `Preload.ts` builds `window.vscode` from `context`,
`ipcMessagePort`, `ipcRenderer`, `process`, `webFrame` and `webUtils`, and
installs it only under `IsTauri`. Subscriptions are tracked in a `Set` keyed by
identity (not by channel), so `once()` disposes before the listener runs and a
disposal requested before `listen` resolves is honoured when it does.

**Drop-In `IMainProcessService`** - `TauriMainProcessService` is a drop-in
replacement for `VS Code`'s `ElectronIPCMainProcessService`. `channel.call()`
becomes a `MountainIPCInvoke` invoke; `channel.listen()` resolves through
`ChannelEventBridge` onto `sky://` Tauri events.

**Tiered Routing** - `ResolveRoute` resolves a channel id to a wire prefix using
`ChannelRouteMap` aliases and predicate prefixes, and returns `null` when the
prefix set of the generated `Channel` registry does not own the id. `TierIPC`
accepts `Mountain` (default), `NodeDeferred` and `Node`; `Tier*` overrides exist
for `Terminal`, `SCM`, `Debug`, `LanguageFeatures`, `Search`, `OutputChannel`,
`NativeHost`, `TreeView`, `Storage`, `Model`, `Tasks`, `Auth`, `WebSocket` and
`Encryption`. Unknown prefixes fall back to `TierIPC`.

**Channel Stubs** - `StubChannels` (`IPC/ChannelStub.ts`) answers channels that
Mountain does not serve yet without invoking anything, and warns once per
channel name so an activation storm cannot flood the log.

**Channel Events** - `ChannelEventBridge` maps a channel and event name to a
`sky://` event (from `SkyEvent`: `sky://configuration/changed`,
`sky://extensions/installed`, `sky://extensions/uninstalled`,
`sky://debug/start`, `sky://decoration/set-ranges`, ...) plus an optional `Map`
that reshapes the payload. One table, two readers: this service and Sky's
renderer-side `Polyfill/IPC/Renderer/Shim.ts`.

**Cancellation** - `Correlation` mints a `correlationId` for every outbound
`MountainIPCInvoke` and places it beside `method`/`params`, never inside
`params`. A caller that walks away (abort signal, cancellation token, timeout)
sends a `MountainIPCReceiveMessage` envelope with `Kind: "Cancel"`,
`Type: "cancel"` and a `Reason`, and is rejected with `CancelledError`.

**Direct `Cocoon` Path** - `MistWebSocketTransport` carries the Sky↔Cocoon
extension-API traffic over a WebSocket instead of the Mountain gRPC hop: secret
authentication as the WebSocket subprotocol or `?secret=`, exponential backoff
from 100 ms to 5 s (dead after 30 s), a 5 s per-call deadline with a 15 s hard
ceiling, `MistTimeoutError` for a silent peer, and rate-limited malformed-reply
warnings.

**Shim Layer** - `Shim/Type.ts` defines the shared contract: `ShimLevel`
(`None`, `Proxy`, `Replace`, `Own`, `Preempt`), `SwallowAction` (`SWALLOW`,
`PASSTHROUGH`, `MIXED`, `DISCARD`), `RedirectTarget` (`Wind`, `Cocoon`,
`Mountain`, `Sky`, `None`). `SwallowMap` evaluates the generated
`Generated/SwallowRules.ts` provider rows, `RedirectBus` routes swallowed events
to the owning service, and `IPCInterceptor`, `EventInterceptor`, `NetworkProxy`,
`AsyncProxy` and `Gate` perform the interception.

**File System Provider** - A `VS Code`-compatible `FileSystemProvider` interface
and implementation, `MountainCommands` for the command surface, `URI` and
`FileSystemProviderError` types.

**Install Pipeline** - `Function/Install/Function` resolves the host
configuration (`ResolveConfiguration`, with a `Fallback` path when
`MountainIPCInvoke` fails), installs the preload (`Install`), and creates the
process bridge (`CreateProcess`).

**Dev Diagnostics** - `DisposableLeakTracker` is a port of `VS Code`'s
`TRACK_DISPOSABLES` tracker: an allocation stack is captured per tracked
disposable and a 3 s deferred check warns when it was never disposed or
parented. It is compiled out unless `__TRACK_DISPOSABLES__` is `true`, and every
export is a strict no-op otherwise.

**Build Configuration** - ESBuild config lives in
`Source/Configuration/ESBuild/` (`Config/BaseConfig.ts`, `TargetConfig.ts`,
`CompileConfig.ts`, constants `PathConstant`, `BoundConstant`,
`EnvironmentConstant`), with generated `Defines.ts` and the
`tsconfig/Target/Compile.json` target.

---

## Core Architecture Principles 🏗️

| Principle                        | Description                                                                                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **VS Code Names the Channels**   | Channel ids come from the generated `Channel` registry (the `TypeScript` mirror of `Element/Common/Configuration/Source/IPC/Channel.rs`); aliases and predicate prefixes come from the generated `ChannelRouteMap`. No route is authored in Wind. |
| **Tauri Is the Only Wire**       | Requests are `MountainIPCInvoke`, envelopes (including `Cancel`) are `MountainIPCReceiveMessage`, and events are `sky://...` Tauri events. There is no side channel.                                                                              |
| **Tier Is Data**                 | `TierIPC` and the per-subsystem `Tier*` values are read from `import.meta.env`, then `globalThis.__LandTiers`, then a default. A prefix with no mapping falls back to `TierIPC`.                                                                  |
| **No Silent Drops**              | Unroutable channels miss, stub channels warn once, and cancellations reject with `CancelledError`. Nothing returns `undefined` to stand in for a failure that was swallowed.                                                                      |
| **Shim Is Off by Default**       | `TierShim` defaults to `None`; `IPCInterceptor` is a passthrough and is dead-code-eliminated when it is.                                                                                                                                          |
| **Zero `console.*` in Services** | Services trace with `performance.mark()` and the buffered `RenderDevLog` sink, never `console.log`.                                                                                                                                               |

---

## System Architecture 🏗️

```mermaid
graph TB
    subgraph RENDERER["Renderer - Sky workbench page"]
        WORKBENCH["Compiled VS Code workbench"]
        PRELOAD["Preload.ts - window.vscode"]
        SERVICE["TauriMainProcessService - IMainProcessService / IChannel"]
        ROUTE["ChannelRoute - ResolveRoute"]
        STUB["ChannelStub - StubChannels"]
        EVENT["ChannelEventBridge - sky:// events"]
        SHIM["Shim - SwallowMap / RedirectBus / Interceptors"]
    end

    subgraph HOST["Tauri host"]
        INVOKE["invoke MountainIPCInvoke / MountainIPCReceiveMessage"]
        EMIT["emit sky://..."]
        DEVLOG["RenderDevLog sink"]
    end

    subgraph TIERS["Tiers"]
        MOUNTAIN["Mountain - Rust main process"]
        COCOON["Cocoon - extension host via cocoon:request"]
        MIST["MistWebSocketTransport - direct WebSocket"]
    end

    WORKBENCH --> PRELOAD
    PRELOAD --> SERVICE
    SERVICE --> SHIM
    SHIM --> ROUTE
    ROUTE --> STUB
    ROUTE --> INVOKE
    INVOKE --> MOUNTAIN
    INVOKE --> COCOON
    SERVICE --> MIST
    MIST --> COCOON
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

| Path                        | Protocol / Mechanism                                     | Use Case                                               |
| --------------------------- | -------------------------------------------------------- | ------------------------------------------------------ |
| Workbench 📄 → `Preload`     | `window.vscode` + `land-preload-ready`                   | Expose the preload globals before the workbench boots  |
| `Preload` 🍃 → `Mountain` ⛰️ | Tauri `invoke("MountainIPCInvoke")`                      | Channel calls, configuration fetch                     |
| `Mountain` ⛰️ → Workbench   | Tauri `emit("sky://...")` + `ChannelEventBridge`         | Configuration, extensions, debug and decoration events |
| Service 🍃 → `Cocoon` 🦋      | `cocoon:request` relay (`Node` / `NodeDeferred` tiers)   | Extension-host namespaces and workspace state          |
| Service 🍃 → `Cocoon` 🦋      | `MistWebSocketTransport` WebSocket                       | Direct Sky↔Cocoon extension-API traffic                |
| Service 🍃 → `RenderDevLog`  | Tauri `invoke("RenderDevLog")`, 20 entries per 100 ms    | Dev-log sink for channel and preload diagnostics       |
| Service 🍃 → `Cancel`        | `invoke("MountainIPCReceiveMessage")` + `Kind: "Cancel"` | Cancel an in-flight request by `correlationId`         |

---

## Key Components 🧩

| Component               | Path                                                                                                                                           | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preload                 | `Source/Preload.ts`                                                                                                                            | Atomic preload script: `window.vscode` (`context`, `ipcMessagePort`, `ipcRenderer`, `process`, `webFrame`, `webUtils`), subscription registry, `ipcMessagePort.acquire` handshake, `land-preload-ready`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ESBuild Entry           | `Source/ESBuild.ts`, `Source/Configuration/ESBuild/`                                                                                           | `BaseConfig`, `TargetConfig`, `CompileConfig`; constants `PathConstant`, `BoundConstant`, `EnvironmentConstant`; `Wind.ts` and `index.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Defines                 | `Source/Configuration/Defines.ts`                                                                                                              | Generated build-time defines consumed by the ESBuild target.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| tsconfig                | `Source/Configuration/tsconfig/Target/Compile.json`, `tsconfig.check.json`                                                                     | Compile target and the type-check project used by `pnpm run type-check`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Generated Surface Tree  | `Configuration/Generated/{SurfaceTable.ts,Policy.ts,Shortcuts.ts,UI.ts,Protocol.ts,Module.ts}`, `Configuration/Override/{README.md,Module.ts}` | The surface identity and ledger tree: `SurfaceTable.ts` and the typed ledger tables (`Policy.ts`, `Shortcuts.ts`, `UI.ts`, `Protocol.ts`) plus `Module.ts` are emitted from Water's `FeatureSurface` and ledger data. **Wind is the sole owner of this tree**; Sky resolves the same tables through its `@codeeditorland/wind` dependency rather than keeping a local copy. `SurfaceID` registry (`FindSurface`, `SURFACE_IDS`, `SURFACE_BY_ID`), typed policy/shortcut/UI/protocol lookups (`FindPolicy`, `FindShortcuts`, `FindScenario`, `FindShape`) and the authored override scaffold (`FindOverride`, `ResolveSurface`). Generated files are tracked; regenerate through `Water Emit`. |
| Main Process Service    | `Source/Service/TauriMainProcessService.ts`                                                                                                    | `IMainProcessService`/`IChannel` over `MountainIPCInvoke`; tier gate, stub channels, `ChannelEventBridge`, `LocalFileSystemChannel` from `Generated/IPCStat.ts`, `performance.mark()` traces.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Correlation             | `Source/Service/Correlation.ts`                                                                                                                | Sender half of cancellation: `RequestWithCorrelation`, `Cancel` envelope, `CancelledError`, `CancellationTokenLike`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Disposable Leak Tracker | `Source/Service/DisposableLeakTracker.ts`                                                                                                      | Dev-only tracker behind `__TRACK_DISPOSABLES__`; 3 s deferred report; strict no-op in production.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Mist Transport          | `Source/Service/MistWebSocketTransport.ts`                                                                                                     | Sky↔Cocoon WebSocket transport: secret auth, backoff 100 ms → 5 s, dead after 30 s, 5 s/15 s deadlines, `MistTimeoutError`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| IPC Stat                | `Source/Service/Generated/IPCStat.ts`                                                                                                          | Generated `FileStat` and `LocalFileSystemChannel`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Channel Registry        | `Source/IPC/Channel.ts`, `ChannelRoute.ts`, `ChannelRouteMap.ts`                                                                               | Channel ids, route resolution, generated alias and predicate tables.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Channel Stubs           | `Source/IPC/ChannelStub.ts`, `ChannelStubMap.ts`                                                                                               | `StubChannels` short-circuit table with warn-once bookkeeping.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Channel Events          | `Source/IPC/ChannelEvent.ts`, `SkyEvent.ts`                                                                                                    | Channel event → `sky://` name plus optional payload `Map`; shared with Sky's renderer shim.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| File System             | `Source/FileSystem/` (`Implementation/`, `Interface/`, `Type/`, `Error/`)                                                                      | `FileSystemProvider`, `MountainCommands`, `URI`, `FileStat`, `FileSystemProviderError`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Install                 | `Source/Function/Install/Function/`                                                                                                            | `Install`, `ResolveConfiguration`, `CreateProcess`, `Fallback`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Shim                    | `Source/Shim/`, `Source/Generated/SwallowRules.ts`                                                                                             | `AsyncProxy`, `EventInterceptor`, `Gate`, `IPCInterceptor`, `NetworkProxy`, `RedirectBus`, `SwallowMap`, `Type`; generated provider rules.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Workbench               | `Source/Workbench/`                                                                                                                            | `WorkbenchIntegrationService` interface, implementation and type.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Types                   | `Source/Types/`                                                                                                                                | `IPCMessage`, `IPCRendererEvent`; sandbox interfaces (`ISandboxConfiguration`, `SandboxGlobals`, `SandboxContext`, `SandboxNodeProcess`, `IPCMessagePort`, `IPCRenderer`, `ProcessEnvironment`, `WebFrame`, `WebUtils`); `ConfigurationNotReadyError`, `SandboxNotReadyError`, `IPCChannelError`.                                                                                                                                                                                                                                                                                                                                                                                             |
| Model                   | `Model/Services.md`, `Model/Channels.md`, `Model/Changes.md`                                                                                   | Authored notes on the service inventory, channel inventory and change history.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Test                    | `Test/DisposableLeakTracker.test.ts`, `Test/GeneratedSurface.test.ts`, `vitest.config.ts`                                                      | Vitest suite with `__DEV__=true`, `__TRACK_DISPOSABLES__=true`, `__INCREMENT__="test"`, including generated surface registry and override-default assertions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Traces                  | `Dockerfile`, `docker-compose.yml`                                                                                                             | `node:22-alpine` container running `Target/Preload.js` beside Jaeger (OTLP `4318`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

---

## Project Structure 🗺️

```text
Wind/
├── Configuration/                  # Generated surface tree (Generated/, Override/) and ESBuild outputs
├── Documentation/
│   ├── GitHub/                     # README.md, Architecture.md, DeepDive.md
│   ├── Rust/
│   └── VscodeIntegration.md
├── Model/                          # Services.md, Channels.md, Changes.md
├── Source/
│   ├── Configuration/
│   │   ├── Defines.ts
│   │   ├── ESBuild/                # Wind.ts, Target.ts, index.ts, Config/, Constant/
│   │   └── tsconfig/Target/Compile.json
│   ├── FileSystem/
│   │   ├── Error/                  # FileSystemProviderError.ts
│   │   ├── Implementation/         # FileSystemProviderImplementation.ts, MountainCommands.ts
│   │   ├── Interface/              # FileSystemProvider.ts
│   │   ├── Type/                   # URI.ts, FileType.ts, FileSystemType.ts
│   │   └── README.md
│   ├── Function/Install/Function/  # Install.ts, ResolveConfiguration.ts, CreateProcess.ts, Fallback.ts
│   ├── Generated/                  # SwallowRules.ts
│   ├── IPC/                        # Channel.ts, ChannelEvent.ts, ChannelRoute.ts, ChannelRouteMap.ts,
│   │                               # ChannelStub.ts, ChannelStubMap.ts, SkyEvent.ts
│   ├── Service/
│   │   ├── Generated/IPCStat.ts
│   │   ├── Correlation.ts
│   │   ├── DisposableLeakTracker.ts
│   │   ├── MistWebSocketTransport.ts
│   │   └── TauriMainProcessService.ts
│   ├── Shim/                       # AsyncProxy.ts, EventInterceptor.ts, Gate.ts, IPCInterceptor.ts,
│   │                               # NetworkProxy.ts, RedirectBus.ts, SwallowMap.ts, Type.ts
│   ├── Types/
│   │   ├── Error/                  # ConfigurationNotReadyError.ts, SandboxNotReadyError.ts, IPCChannelError.ts
│   │   ├── Interface/              # ISandboxConfiguration.ts, SandboxGlobals.ts, SandboxContext.ts,
│   │   │                           # SandboxNodeProcess.ts, IPCMessagePort.ts, IPCRenderer.ts,
│   │   │                           # ProcessEnvironment.ts, WebFrame.ts, WebUtils.ts
│   │   └── Type/                   # IPCMessage.ts, IPCRendererEvent.ts
│   ├── Workbench/                  # Implementation/, Interface/, Type/, index.ts
│   ├── ESBuild.ts
│   ├── Preload.ts
│   └── prepublishOnly.sh         # The only shell script
├── Test/                           # DisposableLeakTracker.test.ts
├── Dockerfile
├── docker-compose.yml
├── vitest.config.ts
├── tsconfig.json
├── tsconfig.check.json
└── package.json
```

---

## In the Land Project 🔌

**Wind** is the renderer-side bridge of the **Land** Code Editor. It is the
layer between **Sky** 🌌 (the workbench UI) and **Mountain** ⛰️ (the `Rust` main
process), and it is what makes the compiled `VS Code` workbench believe it is
running on `Electron`'s `IMainProcessService`.

**Wind** sits alongside **Rest** 🌊 (the bundler and the `VS Code` type source),
**Common** 🧩 (the shared `Channel` registry), **Cocoon** 🦋 (the extension
host), **Sky** 🌌 (the workbench UI) and **Worker** 🍩 (the service worker).

### Integration 🔗

| Consumer        | How Wind is Used                                                                                                                                                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mountain** ⛰️ | Serves `MountainIPCInvoke`, receives `MountainIPCReceiveMessage` envelopes, and mirrors Wind's route → tier map in `WindServiceHandlers`.                                                                                                          |
| **Cocoon** 🦋    | Reached through Mountain's `cocoon:request` relay (`Node` / `NodeDeferred`) and directly over `MistWebSocketTransport`.                                                                                                                            |
| **Sky** 🌌       | Consumes Wind's built `Target/` output, resolves Wind's generated `SurfaceTable.ts`/`Module.ts` through the `@codeeditorland/wind` dependency, imports the `ChannelEventBridge`/`ChannelRoute` tables, and mirrors `Correlation`'s wire constants. |
| **Common** 🧩    | Owns the `Channel` registry (`Element/Common/Configuration/Source/IPC/Channel.rs`) that `Source/IPC/Channel.ts` mirrors.                                                                                                                           |
| **Rest** 🌊      | Supplies the compiled `VS Code` `ipc` and `event` types Wind imports from `@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/...`.                                                                                                               |
| **Worker** 🍩    | Caches the `/Static/Application/*` assets that carry the preload and workbench bundles into the page.                                                                                                                                              |
| **Tauri** ⚙️    | Host: provides `@tauri-apps/api` `invoke`/`emit`/`listen` and `window.__TAURI_INTERNALS__`.                                                                                                                                                        |

---

## Getting Started 🚀

### Prerequisites 📦

- **Node.js** 22 or later (the container image is `node:22-alpine`)
- **pnpm** (the workspace package manager)
- A `Tauri` v2 host with `window.__TAURI_INTERNALS__` - a plain browser never
  installs `window.vscode`
- **Mountain** running with `WindServiceHandlers` for any non-stub channel

### Build 📦

```bash
cd Element/Wind
pnpm install
pnpm run prepublishOnly   # the only shell script; production build
```

Development builds are driven by the package tooling directly; the build
direction keeps no shell wrappers beyond `prepublishOnly.sh`.

### Test 🧪

```bash
cd Element/Wind

# Vitest suite (Test/DisposableLeakTracker.test.ts)
pnpm run test

# Type-check against tsconfig.check.json
pnpm run type-check
```

`vitest.config.ts` bakes `__DEV__=true`, `__TRACK_DISPOSABLES__=true` and
`__INCREMENT__="test"`, so the dev-only tracker is live under test and dead in
the production bundle.

### Tier Configuration 📟

`TierIPC` picks the default tier and `Tier*` overrides one subsystem. Each key
is read from `import.meta.env` first, then from `globalThis.__LandTiers`, then
falls back to its default:

```bash
TierIPC=Mountain        # Mountain (default) | NodeDeferred | Node
TierTerminal=Node
TierTasks=Node          # Tasks and Auth default to Node
TierAuth=Node
TierWebSocket=Disabled  # WebSocket tier defaults to Disabled
```

```ts
// Runtime override - consulted only when import.meta.env has no value
globalThis.__LandTiers = { TierIPC: "NodeDeferred", TierTerminal: "Node" };
```

Per-subsystem keys: `TierTerminal`, `TierSCM`, `TierDebug`,
`TierLanguageFeatures`, `TierSearch`, `TierOutputChannel`, `TierNativeHost`,
`TierTreeView`, `TierStorage`, `TierModel`, `TierTasks`, `TierAuth`,
`TierWebSocket`, `TierEncryption`.

### Wire Format 📋

A channel call is the `MountainIPCInvoke` command; `correlationId` rides beside
`method` and `params`, never inside `params`:

```jsonc
// invoke args of the Tauri command `MountainIPCInvoke`
{ "method": "search:findInFiles", "params": [ ... ], "correlationId": "wind-1a2b3c4d-17" }
```

A cancellation is a `MountainIPCReceiveMessage` envelope:

```jsonc
// invoke args of the Tauri command `MountainIPCReceiveMessage`
{
	"message": {
		"channel": "wind",
		"data": {
			"CorrelationId": "wind-1a2b3c4d-17",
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
| `typescript`           | `7.0.2`   | `TypeScript` compilation                                             |
| `@playform/build`      | `0.3.6`   | Build entry resolution (`Entry.js`)                                  |
| `@types/node`          | `26.6.12` | `Node` type definitions for the build scripts                        |
| `cross-env`            | `10.1.0`  | Cross-platform environment variables in scripts                      |
| `deepmerge-ts`         | `8.0.2`   | Typed merge of `ESBuild` `BuildOptions`                              |
| `ulid`                 | `3.0.2`   | Build-increment identifier                                           |

---

## Security 🔒

- **`window.vscode` is installed only under `Tauri`.** `Preload.ts` checks
  `IsTauri` before touching `window`; the `else` branch stays empty so the
  `Astro` SSR pass - where `window` is a `Node` polyfill - never claims a
  preload it did not perform.
- **No channel reaches an undeclared command.** `ResolveRoute` returns `null`
  when no prefix in the generated `Channel` registry owns the id, and the caller
  treats that as a miss. `StubChannels` answers known-unimplemented channels
  locally, warning once per channel, instead of invoking.
- **The correlation id never enters `params`.** It sits next to `method` and
  `params`, so a handler that reads the positional argument array never sees it;
  the cancel envelope is a separate `MountainIPCReceiveMessage` command scoped
  by `(channel, correlationId)`.
- **WebSocket authentication is explicit.** `MistWebSocketTransport` sends the
  shared secret as the WebSocket subprotocol (`new WebSocket(url, [secret])`) or
  a `?secret=` query parameter, enforces a 5 s per-call deadline with a 15 s
  ceiling, reconnects with exponential backoff (100 ms → 5 s, dead after 30 s),
  and rate-limits malformed-reply warnings to 5 per 10 s.
- **The shim is off by default.** `TierShim` defaults to `None`. `ShimLevel`
  (`None`, `Proxy`, `Replace`, `Own`, `Preempt`) is a build-time value, and the
  `IPCInterceptor` wrapper is dead-code-eliminated when it is `None`.
- **Dev-only diagnostics stay out of production.** `DisposableLeakTracker` is a
  strict no-op unless `__TRACK_DISPOSABLES__` is baked in as `true`, and the
  `RenderDevLog` sink is fire-and-forget with a 20-entry cap per 100 ms window.
- **Filesystem paths are not disclosed.** `webUtils.getPathForFile` returns a
  pseudo-path (`file://<name>`) because `Tauri` does not expose real filesystem
  paths to the renderer.
- **Report a vulnerability** through the
  [Security Policy](https://github.com/CodeEditorLand/Wind/security/policy).

---

## Compatibility 🔌

Wind is designed to be compatible with:

| Target          | Integration                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------------- |
| **Mountain** ⛰️ | Serves `MountainIPCInvoke` and `MountainIPCReceiveMessage`; its `WindServiceHandlers` mirrors Wind's tier map. |
| **Cocoon** 🦋    | Extension host reached through `cocoon:request` or the direct `MistWebSocketTransport` WebSocket.              |
| **Sky** 🌌       | Workbench UI that consumes Wind's `Target/` output and the shared route/event tables.                          |
| **Common** 🧩    | Supplies the `Channel` registry and route metadata the generated tables mirror.                                |
| **Rest** 🌊      | Provides the compiled `VS Code` `ipc` and `event` types and the build pipeline.                                |
| **Tauri** ⚙️    | Host runtime (`@tauri-apps/api` v2.13.0); `window.vscode` is installed only when `IsTauri` is true.            |

---

## API Reference 📖

- [Wind Documentation](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/README.md) -
  complete documentation index
- [Architecture](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/Architecture.md) -
  preload, transport, routing and tier structure
- [Deep Dive](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/DeepDive.md) -
  channel routing, events and the shim contract
- [Model/Services](https://github.com/CodeEditorLand/Wind/tree/Current/Model/Services.md) -
  service inventory
- [Model/Channels](https://github.com/CodeEditorLand/Wind/tree/Current/Model/Channels.md) -
  channel inventory and wire prefixes
- [Model/Changes](https://github.com/CodeEditorLand/Wind/tree/Current/Model/Changes.md) -
  change history
- [FileSystem](https://github.com/CodeEditorLand/Wind/tree/Current/Source/FileSystem/README.md) -
  the `FileSystemProvider` surface and `MountainCommands`

---

## Related Documentation 📖

- [Land Documentation](https://github.com/CodeEditorLand/Land/tree/Current/Documentation/GitHub/README.md) -
  complete documentation index
- [CHANGELOG](https://github.com/CodeEditorLand/Wind/tree/Current/CHANGELOG.md) -
  version history
- **Rest** 🌊 - bundler and `VS Code` type source -
  [GitHub](https://github.com/CodeEditorLand/Rest)
- **Common** 🧩 - shared abstract foundation and `Channel` registry -
  [GitHub](https://github.com/CodeEditorLand/Common)
- **Mountain** ⛰️ - main application process -
  [GitHub](https://github.com/CodeEditorLand/Mountain)
- **Cocoon** 🦋 - extension host -
  [GitHub](https://github.com/CodeEditorLand/Cocoon)
- **Sky** 🌌 - workbench UI layer -
  [GitHub](https://github.com/CodeEditorLand/Sky)
- **Worker** 🍩 - service worker -
  [GitHub](https://github.com/CodeEditorLand/Worker)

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
for a history of changes.

---

## Funding & Acknowledgements 🙏🏻

**Land** 🏞️ is proud to be an open-source endeavor. Our journey is significantly
supported by the organizations and projects that believe in the future of
open-source software.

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

**Project Maintainers**: Source Open
([Source/Open@editor.land](mailto:Source/Open@editor.land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Wind) |
[Report an Issue](https://github.com/CodeEditorLand/Wind/issues) |
[Security Policy](https://github.com/CodeEditorLand/Wind/security/policy)
