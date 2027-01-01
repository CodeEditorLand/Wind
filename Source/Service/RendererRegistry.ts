/**
 * # Wind/Source/Service/RendererRegistry.ts: per-window / per-host renderer registry for multi-* routes.
 *
 * @module Service/RendererRegistry
 *
 * ## Contract
 *
 * - `CreateRendererRegistry(Route?, Create?)` returns a registry that owns one
 *   `TauriMainProcessService` per renderer scope key: `window:<WindowID>`
 *   (`ForWindow`) and `host:<HostID>` (`ForHost`). The same key returns the
 *   same instance (including its channel cache); different keys return
 *   distinct instances, so multi-window (R35) and multi-host (R16/R37) routes
 *   never share a channel cache across windows/hosts.
 * - `Dispose(Key)` / `DisposeWindow(WindowID)` / `DisposeHost(HostID)` drop
 *   and dispose one instance; `Keys()` and `Size()` report the live set.
 * - `Plan` is `RendererPlan(Route)`; `Multiplicity` exposes the route's
 *   `Windows`/`Workspace`/`Hosts` axes. A headless route (`Plan.Headless`, R33/
 *   R34) has no window renderer: `ForWindow`/`ForHost` throw
 *   `RendererRegistry: headless route has no renderer` instead of creating one.
 *   A route whose renderer transport is not Wind's (`Plan.MainProcessService ===
 *   "None"`: `ServerWS`, `WebSocketDirect`, `ElectronIPC`, `None`; the
 *   vanilla workbench owns its own wire) throws
 *   `RendererRegistry: route <id> has no Wind renderer transport (renderer
 *   <name>)` instead of creating a fake Tauri service.
 * - `Create(Key, Kind, ID)` defaults to the route selection through
 *   `SelectTransport(Route)` + `MainProcessServiceFactory`: a `VinegRPC` /
 *   `VinegRPCWeb` route creates one `gRPCChannelClient` per scope key (its
 *   `getChannel` delegates to the shared `TauriMainProcessService` over the
 *   gRPC `MountainDispatch`); every other route creates
 *   `new TauriMainProcessService(ID)` (a numeric window id; string ids map to
 *   `Number(ID) || 0`). `TauriChannelClient` is asynchronous (`CreateTauriChannelClient`)
 *   and stays owned by the vanilla workbench bootstrap; this registry keeps
 *   the Tauri channel bridge for that route.
 * - `MUST` create each keyed instance once; `Test/RendererRegistry.test.ts`
 *   proves caching, isolation, disposal and the headless refusal.
 *
 * ## Limits
 *
 * - Multi-window/workspace/host multiplicity itself is owned by Mountain (N
 *   webview windows, N extension hosts, workspace routing); Wind only keys its
 *   own per-window/per-host renderer instances here.
 * - Does not register DOM listeners or manage window lifecycle events; the
 *   shell disposes a window with `DisposeWindow`.
 */

export * from "./RendererRegistry/Type.js";

export * from "./RendererRegistry/Function.js";
