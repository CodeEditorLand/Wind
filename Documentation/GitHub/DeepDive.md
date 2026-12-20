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
				Wind&#x2001;🍃
			</h3>
		</td>
	</tr>
</table>

---

# **Wind**&#x2001;🍃&#x2001;Deep Dive & Architecture

**Wind** is the renderer-side `Electron` → `Tauri` compatibility layer of the
Land Code Editor. It supplies the surface the compiled `VS Code` workbench
assumes it is running against and translates that surface onto `Tauri`. It is
not a `VS Code` service reimplementation: channel ids, routes and surface
identities are generated from `Common` and `Water`; Wind owns the transport,
the preload and the generated surface identity tree.

---

## Core Architecture Principles

| Principle                        | Description                                                                                                                                                                                                                                       | Key Components Involved                                            |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------- |
| **VS Code Names the Channels**   | Channel ids come from the generated `Channel` registry (the `TypeScript` mirror of `Element/Common/Configuration/Source/IPC/Channel.rs`); aliases and predicate prefixes come from the generated `ChannelRouteMap`. No route is authored in Wind. | `Source/IPC/Channel.ts`, `ChannelRoute.ts`, `ChannelRouteMap.ts`   |
| **Tauri Is the Only Wire**       | Requests are `MountainIPCInvoke`, envelopes (including `Cancel`) are `MountainIPCReceiveMessage`, and events are `sky://...` Tauri events. There is no side channel.                                                                              | `TauriMainProcessService.ts`, `ChannelEvent.ts`                    |
| **Tier Is Data**                 | `TierIPC` and the per-subsystem `Tier*` values are read from `import.meta.env`, then `globalThis.__LandTiers`, then a default. A prefix with no mapping falls back to `TierIPC`.                                                                  | `TierIPC`, `Tier*`, `ResolveRoute`                                 |
| **No Silent Drops**              | Unroutable channels miss, stub channels warn once, and cancellations reject with `CancelledError`. Nothing returns `undefined` to stand in for a failure that was swallowed.                                                                      | `StubChannels`, `Correlation`, `CancelledError`                    |
| **Wind Owns the Surface Tree**   | `Configuration/Generated/{SurfaceTable.ts,Module.ts}` is emitted from Water's `FeatureSurface` data and lives only in Wind; Sky resolves it through `@codeeditorland/wind`.                                                                       | `Configuration/Generated/*`, `Configuration/Override/*`            |
| **Shim Is Off by Default**       | `TierShim` defaults to `None`; `IPCInterceptor` is a passthrough and is dead-code-eliminated when it is.                                                                                                                                          | `Source/Shim/*`, `Source/Generated/SwallowRules.ts`                |
| **Zero `console.*` in Services** | Services trace with `performance.mark()` and the buffered `RenderDevLog` sink, never `console.log`.                                                                                                                                               | `TauriMainProcessService.ts`                                       |

---

## Deep Dive into `Wind`'s Components

### 1. `Preload.ts` (The Environmental Foundation)

`Source/Preload.ts` runs in the `Tauri` webview before the workbench bundle
loads:

- **`window.vscode`** - built from `context`, `ipcMessagePort`, `ipcRenderer`,
  `process`, `webFrame` and `webUtils`, and installed only under `IsTauri`.
- **Subscriptions** - tracked in a `Set` keyed by identity (not by channel), so
  `once()` disposes before the listener runs and a disposal requested before
  `listen` resolves is honoured when it does.
- **Handshake** - answers `ipcMessagePort.acquire` for the extension host.
- **Readiness** - dispatches `land-preload-ready`.

Workbench code that must wait for the preload listens once:

```ts
await new Promise<void>((Resolve) => {
	if ((window as any).vscode) return Resolve();

	window.addEventListener("land-preload-ready", () => Resolve(), {
		once: true,
	});
});
```

### 2. `TauriMainProcessService` (The Transport)

`TauriMainProcessService` is a drop-in replacement for `VS Code`'s
`ElectronIPCMainProcessService`:

- `channel.call()` → `invoke("MountainIPCInvoke", { method, params, correlationId })`.
- `channel.listen()` → `ChannelEventBridge` → `sky://` Tauri events.
- Tier gate → `ResolveRoute` → `StubChannels` when the channel is known but not
  served yet.
- `LocalFileSystemChannel` is built from the generated `Generated/IPCStat.ts`.

### 3. `Correlation` and Cancellation

Every outbound `MountainIPCInvoke` carries a `correlationId` beside `method` and
`params`, never inside `params`, so a handler that reads the positional argument
array never sees it. A caller that walks away (abort signal, cancellation token,
timeout) sends a `MountainIPCReceiveMessage` envelope scoped by
`(channel, correlationId)`:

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

and is rejected with `CancelledError`.

### 4. `MistWebSocketTransport` (The Direct Cocoon Path)

`MistWebSocketTransport` carries `Sky` ↔ `Cocoon` extension-API traffic over a
WebSocket instead of the Mountain gRPC hop:

- Secret authentication as the WebSocket subprotocol (`new WebSocket(url, [secret])`)
  or a `?secret=` query parameter.
- Exponential backoff from 100 ms to 5 s (dead after 30 s).
- A 5 s per-call deadline with a 15 s hard ceiling.
- `MistTimeoutError` for a silent peer; malformed-reply warnings rate-limited to
  5 per 10 s.

### 5. `ChannelEventBridge` (The Event Table)

`ChannelEventBridge` maps a channel and event name to a `sky://` event from
`SkyEvent` (`sky://configuration/changed`, `sky://extensions/installed`,
`sky://extensions/uninstalled`, `sky://debug/start`,
`sky://decoration/set-ranges`, ...) plus an optional `Map` that reshapes the
payload. One table, two readers: this service and Sky's renderer-side
`Polyfill/IPC/Renderer/Shim.ts`.

### 6. Generated Surface Tree and Overrides

`Configuration/Generated/{SurfaceTable.ts,Module.ts}` is the surface identity
tree emitted from Water's `FeatureSurface` data:

- **Wind is the sole owner of this tree.** No other Element keeps a local copy;
  Sky resolves `@codeeditorland/wind/SurfaceTable.js`.
- `SurfaceTable.ts` holds the `SurfaceID` registry (`FindSurface`,
  `SURFACE_IDS`, `SURFACE_BY_ID`).
- `Module.ts` holds the authored override scaffold (`FindOverride`,
  `ResolveSurface`).
- Generated files are tracked; regenerate them through `Water Emit`, never by
  hand.

### 7. `Shim` (The Optional Interception Layer)

`Shim/Type.ts` defines the shared contract:

| Type             | Values                                                        |
| ---------------- | ------------------------------------------------------------- |
| `ShimLevel`      | `None`, `Proxy`, `Replace`, `Own`, `Preempt`                  |
| `SwallowAction`  | `SWALLOW`, `PASSTHROUGH`, `MIXED`, `DISCARD`                  |
| `RedirectTarget` | `Wind`, `Cocoon`, `Mountain`, `Sky`, `None`                   |

`SwallowMap` evaluates the generated `Generated/SwallowRules.ts` provider rows,
`RedirectBus` routes swallowed events to the owning service, and `IPCInterceptor`,
`EventInterceptor`, `NetworkProxy`, `AsyncProxy` and `Gate` perform the
interception. `TierShim` defaults to `None`.

---

## Tier Configuration

`TierIPC` picks the default tier and `Tier*` overrides one subsystem:

```bash
TierIPC=Mountain        # Mountain (default) | NodeDeferred | Node
TierTerminal=Node
TierTasks=Node          # Tasks and Auth default to Node
TierAuth=Node
TierWebSocket=Disabled  # WebSocket tier defaults to Disabled
```

Per-subsystem keys: `TierTerminal`, `TierSCM`, `TierDebug`,
`TierLanguageFeatures`, `TierSearch`, `TierOutputChannel`, `TierNativeHost`,
`TierTreeView`, `TierStorage`, `TierModel`, `TierTasks`, `TierAuth`,
`TierWebSocket`, `TierEncryption`.

```ts
// Runtime override - consulted only when import.meta.env has no value
globalThis.__LandTiers = { TierIPC: "NodeDeferred", TierTerminal: "Node" };
```

---

## Build, Telemetry and Diagnostics

- **Build:** `Source/prepublishOnly.sh` is the only shell script. The build is
  single-`Variant` (`Maintain Build --Variant <name> --Profile ...`), configured
  at build time, producing precompiled JS/TS.
- **Telemetry:** `PostHog` is decommissioned. Development-only, opt-in `OTLP`
  spans are configured through `.env.Land.Telemetry` (`Pipe`, `Emit`, `Capture`,
  `Trace`, `Record`); release builds ship with zero telemetry.
- **Dev diagnostics:** `DisposableLeakTracker` is a port of `VS Code`'s
  `TRACK_DISPOSABLES` tracker - an allocation stack per tracked disposable and a
  3 s deferred check. It is compiled out unless `__TRACK_DISPOSABLES__` is
  `true`, and every export is a strict no-op otherwise.
- **`RenderDevLog`:** fire-and-forget sink with a 20-entry cap per 100 ms window.

---

## Security

- **`window.vscode` is installed only under `Tauri`.** `Preload.ts` checks
  `IsTauri` before touching `window`; the `else` branch stays empty.
- **No channel reaches an undeclared command.** `ResolveRoute` returns `null`
  when no prefix in the generated `Channel` registry owns the id.
- **The correlation id never enters `params`.**
- **WebSocket authentication is explicit** (subprotocol or `?secret=`), with
  deadlines and backoff.
- **The shim is off by default** (`TierShim=None`).
- **Filesystem paths are not disclosed.** `webUtils.getPathForFile` returns a
  pseudo-path (`file://<name>`) because `Tauri` does not expose real filesystem
  paths to the renderer.
- **Report a vulnerability** through the
  [Security Policy](https://github.com/CodeEditorLand/Wind/security/policy).

---

## Development Guidelines

### Adding a Channel Route

1. Add or confirm the channel id in `Element/Common/Configuration/Source/IPC/Channel.rs`.
2. Regenerate `Source/IPC/Channel.ts`, `ChannelRouteMap.ts` and
   `Source/Generated/SwallowRules.ts` through `Maintain Codegen Sync`.
3. Mirror the route → tier map in Mountain's `WindServiceHandlers`.
4. Add a stub row only when the channel is intentionally unimplemented.

### Adding a Surface Override

1. Read the generated row in `Configuration/Generated/SurfaceTable.ts`.
2. Add the authored override in `Configuration/Override/Module.ts`.
3. Regenerate through `Water Emit`; never edit `Configuration/Generated/*`.

### Testing

```bash
cd Element/Wind

# Vitest suite (Test/DisposableLeakTracker.test.ts, Test/GeneratedSurface.test.ts)
pnpm run test

# Type-check against tsconfig.check.json
pnpm run type-check
```

`vitest.config.ts` bakes `__DEV__=true`, `__TRACK_DISPOSABLES__=true` and
`__INCREMENT__="test"`, so the dev-only tracker is live under test and dead in
the production bundle.

---

## Related Documentation

- [Wind README](https://github.com/CodeEditorLand/Wind/tree/Current/README.md) -
  complete Element overview
- [Architecture](https://github.com/CodeEditorLand/Wind/tree/Current/Documentation/GitHub/Architecture.md) -
  preload, transport, routing and tier structure
- [Model/Channels](https://github.com/CodeEditorLand/Wind/tree/Current/Model/Channels.md) -
  channel inventory and wire prefixes
- [Sky](https://github.com/CodeEditorLand/Sky/tree/Current/Documentation/GitHub/Architecture.md) -
  UI component layer (`Wind` consumer)
- [Cocoon](https://github.com/CodeEditorLand/Cocoon/tree/Current/Documentation/GitHub/Architecture.md) -
  vanilla `VS Code` extension host (single-process)
- [Mountain](https://github.com/CodeEditorLand/Mountain/tree/Current/Documentation/GitHub/Architecture.md) -
  backend (IPC target)

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Wind) |
[Report an Issue](https://github.com/CodeEditorLand/Wind/issues)
