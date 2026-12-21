<table>
	<tr>
		<td colspan="1">
			<h3 align="center">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://editor.land/Dark/Image/GitHub/Land.svg" />
					<source media="(prefers-color-scheme: light)" srcset="https://editor.land/Image/GitHub/Land.svg" />
					<img width="28" alt="Land Logo" src="https://editor.land/Image/GitHub/Land.svg" />
				</picture>
			</h3>
		</td>
		<td colspan="3" valign="top">
			<h3 align="center">
				Wind
			</h3>
		</td>
	</tr>
</table>

---

# **Wind** Architecture

`Wind` is the renderer-side `Electron` → `Tauri` compatibility layer of the
**Land** Code Editor. It supplies the surface the compiled `VS Code` workbench
assumes it is running against, and translates that surface onto `Tauri`:

- `Wind` makes the workbench believe it runs on `Electron`'s
  `IMainProcessService`.
- It installs `window.vscode` (`context`, `ipcMessagePort`, `ipcRenderer`,
  `process`, `webFrame`, `webUtils`) only when the host is `Tauri`.
- It routes channel ids to `Mountain`, `Cocoon` (through `Mountain`'s
  `cocoon:request` relay) or a `WebSocket` peer.
- It reads the single Route/Variant manifest through
  `Source/Configuration/{Route,RouteCatalog}.ts` (`R1`-`R43`).

---

## Table of Contents 📖

1. [Overview](#overview)
2. [System Architecture](#system-architecture)
3. [Preload Surface](#preload-surface)
4. [Main Process Service](#main-process-service)
5. [Channel Routing](#channel-routing)
6. [Generated Surface Tree](#generated-surface-tree)
7. [Shim Layer](#shim-layer)
8. [Build and Telemetry](#build-and-telemetry)
9. [Related Documentation](#related-documentation)

---

## Overview 📋

| Attribute    | Value                                                                   |
| ------------ | ----------------------------------------------------------------------- |
| Language     | `TypeScript`                                                            |
| Host         | `Tauri` v2 (`@tauri-apps/api` `invoke`, `emit`, `listen`)               |
| Wire         | `MountainIPCInvoke`, `MountainIPCReceiveMessage`, `sky://` Tauri events |
| Dependencies | `@codeeditorland/rest`, `@tauri-apps/api`                               |
| Consumed by  | `Sky`, `Mountain` (`WindServiceHandlers` mirrors Wind's tier map)       |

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

### Module Map 🗺️

| Path                                                             | Purpose                                                                                        |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `Source/Preload.ts`                                              | `window.vscode` surface, subscription registry, `ipcMessagePort.acquire`, `land-preload-ready` |
| `Source/Service/TauriMainProcessService.ts`                      | `IMainProcessService` / `IChannel` over `MountainIPCInvoke`                                    |
| `Source/Service/Correlation.ts`                                  | `correlationId` minting, cancel envelope, `CancelledError`                                     |
| `Source/Service/MistWebSocketTransport.ts`                       | Direct `Sky` ↔ `Cocoon` WebSocket transport                                                    |
| `Source/Service/DisposableLeakTracker.ts`                        | Dev-only `__TRACK_DISPOSABLES__` tracker                                                       |
| `Source/IPC/Channel.ts`, `ChannelRoute.ts`, `ChannelRouteMap.ts` | Channel ids, `ResolveRoute`, generated alias/predicate tables                                  |
| `Source/IPC/ChannelStub.ts`, `ChannelStubMap.ts`                 | `StubChannels` warn-once table                                                                 |
| `Source/IPC/ChannelEvent.ts`, `SkyEvent.ts`                      | Channel event → `sky://` name plus optional payload `Map`                                      |
| `Source/FileSystem/`                                             | `FileSystemProvider`, `MountainCommands`, `URI`, `FileStat`                                    |
| `Source/Function/Install/Function/`                              | `Install`, `ResolveConfiguration`, `CreateProcess`, `Fallback`                                 |
| `Source/Shim/`, `Source/Generated/SwallowRules.ts`               | Interception contract and generated provider rules                                             |
| `Source/Configuration/{Route.ts,RouteCatalog.ts}`                | Single Route/Variant reader and the R1-R43 route catalog                                       |
| `Source/Workbench/`                                              | `WorkbenchIntegrationService` interface and implementation                                     |
| `Source/Types/`                                                  | Sandbox interfaces, IPC message types, tagged errors                                           |

---

## Preload Surface 🔌

`Source/Preload.ts` runs before the workbench bundle loads and builds
`window.vscode` from `context`, `ipcMessagePort`, `ipcRenderer`, `process`,
`webFrame` and `webUtils`. It installs the object only under `IsTauri`; the
`else` branch stays empty so the `Astro` SSR pass never claims a preload it did
not perform.

- Subscriptions are tracked in a `Set` keyed by identity (not by channel), so
  `once()` disposes before the listener runs.
- A disposal requested before `listen` resolves is honoured when it does.
- `ipcMessagePort.acquire` completes the extension-host handshake.
- `land-preload-ready` is dispatched once the surface exists.

---

## Main Process Service 🌐

`TauriMainProcessService` is a drop-in replacement for `VS Code`'s
`ElectronIPCMainProcessService`:

- `channel.call()` becomes a `MountainIPCInvoke` Tauri invoke.
- `channel.listen()` resolves through `ChannelEventBridge` onto `sky://` Tauri
  events.
- `Correlation` mints a `correlationId` for every outbound invoke and places it
  beside `method` / `params`, never inside `params`.
- Cancellation sends a `MountainIPCReceiveMessage` envelope with
  `Kind: "Cancel"`, `Type: "cancel"` and a `Reason`, and rejects the caller with
  `CancelledError`.
- Services trace with `performance.mark()` and the buffered `RenderDevLog` sink,
  never `console.*`.

```jsonc
// invoke args of the Tauri command `MountainIPCInvoke`
{ "method": "search:findInFiles", "params": [ ... ], "correlationId": "wind-1a2b3c4d-17" }
```

---

## Channel Routing 🧭

Channel ids come from the generated `Channel` registry (the `TypeScript` mirror
of `Element/Common/Configuration/Source/IPC/Channel.rs`); aliases and predicate
prefixes come from the generated `ChannelRouteMap`. No route is authored in
Wind.

- `ResolveRoute` returns `null` when no prefix in the generated `Channel`
  registry owns the id; the caller treats that as a miss.
- `StubChannels` answers channels Mountain does not serve yet without invoking
  anything, and warns once per channel name.
- `TierIPC` accepts `Mountain` (default), `NodeDeferred` and `Node`;
  per-subsystem overrides exist for `Terminal`, `SCM`, `Debug`,
  `LanguageFeatures`, `Search`, `OutputChannel`, `NativeHost`, `TreeView`,
  `Storage`, `Model`, `Tasks`, `Auth`, `WebSocket` and `Encryption`. Unknown
  prefixes fall back to `TierIPC`.
- Tier values are read from `import.meta.env`, then `globalThis.__LandTiers`,
  then the default. `TierWebSocket` defaults to `Disabled`.
- `ChannelEventBridge` maps a channel and event name to a `sky://` event plus an
  optional payload `Map`; Sky's `Polyfill/IPC/Renderer/Shim.ts` reads the same
  table.

---

## Route Catalog (R19) 🧬

Wind does **not** track a generated surface tree: `Configuration/Generated/` is
not committed at HEAD (the 6 tables emitted by `Water Emit` are untracked dead
output pending Water dropping the Wind target; `Wind 056bbbc4` removed them).
Wind's reader is `Source/Configuration/{Route.ts,RouteCatalog.ts}` (the single
Route/Variant manifest and `R1`-`R43` catalog). Sky keeps no local copy and no
longer resolves `@codeeditorland/wind/SurfaceTable.js` (its override scaffold
was removed in Sky `064e47543`). Generated mirrors Wind does track are under
`Source/` (`IPC/Channel*.ts`, `IPC/SkyEvent.ts`, `Configuration/Defines.ts`,
`Generated/SwallowRules.ts`, `Utility/Tier.ts`, `Service/Generated/IPCStat.ts`)
and are checked by `Maintain Codegen --Check` (`Sync`, `Tier`, `SwallowRules`,
`Identity`, `Product`, `Contract`).

---

## Shim Layer 🔬

`Source/Shim/Type.ts` defines the shared contract: `ShimLevel` (`None`, `Proxy`,
`Replace`, `Own`, `Preempt`), `SwallowAction` (`SWALLOW`, `PASSTHROUGH`,
`MIXED`, `DISCARD`) and `RedirectTarget` (`Wind`, `Cocoon`, `Mountain`, `Sky`,
`None`).

`SwallowMap` evaluates the generated `Generated/SwallowRules.ts` provider rows,
`RedirectBus` routes swallowed events to the owning service, and
`IPCInterceptor`, `EventInterceptor`, `NetworkProxy`, `AsyncProxy` and `Gate`
perform the interception.

> `TierShim` defaults to `None` - zero overhead. The `IPCInterceptor` wrapper is
> dead-code-eliminated when the shim is off.

---

## Build and Telemetry ⚙️

- **Build:** `Source/prepublishOnly.sh` (wrapped by `Source/Run.sh` for the dev
  loop) drives `Rest Compile`. The build is single-`Variant`
  (`Maintain Build --Variant <name> --Profile ...`), configured at build time,
  and produces precompiled JS/TS.
- **Defines:** `Source/Configuration/Defines.ts` is generated from Common's
  define table and consumed by the Rest compile.
- **Telemetry:** `PostHog` is decommissioned. `Wind` emits development-only,
  opt-in `OTLP` spans through the shared `.env.Land.Telemetry` configuration
  (`Pipe`, `Emit`, `Capture`, `Trace`, `Record`); release builds ship with zero
  telemetry.
- **Diagnostics:** `DisposableLeakTracker` is compiled out unless
  `__TRACK_DISPOSABLES__` is `true`; every export is a strict no-op otherwise.

---

## Related Documentation 📖

- [Wind README](https://github.com/CodeEditorLand/Wind/tree/Current/README.md) -
  complete Element overview
- [Deep Dive](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/DeepDive.md) -
  channel routing, events and the shim contract
- [Sky](https://github.com/CodeEditorLand/Sky/tree/Current/Documentation/GitHub/Architecture.md) -
  UI component layer (`Wind` consumer)
- [Cocoon](https://github.com/CodeEditorLand/Cocoon/tree/Current/Documentation/GitHub/Architecture.md) -
  vanilla `VS Code` extension host (single-process)
- [Mountain](https://github.com/CodeEditorLand/Mountain/tree/Current/Documentation/GitHub/Architecture.md) -
  backend (IPC target)
- [Rest](https://github.com/CodeEditorLand/Rest/tree/Current/Documentation/GitHub/Architecture.md) -
  compiled `VS Code` tree and bundler
- [Polyfills](https://github.com/CodeEditorLand/Land/tree/Current/Documentation/GitHub/Polyfills.md) -
  `Preload.ts` surface details

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Wind) |
[Report an Issue](https://github.com/CodeEditorLand/Wind/issues)
