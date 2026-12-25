/**
 * # Wind/Source/Service/TauriMainProcessService.ts: `IChannel` bridge from the workbench to Mountain, Cocoon and Mist.
 *
 * @module TauriMainProcessService
 *
 * ## Contract
 *
 * - `TauriMainProcessService.getChannel(name)` returns one cached `IChannel` per name, resolving its route prefix with `ResolveRoute`.
 * - `TauriChannel.call(command, argument, cancellationToken)` answers stub-listed commands from `StubChannels` first, then dispatches by the resolved tier: `Node` to Cocoon through `cocoon:request`, `WebSocket` to Mist when `TierWebSocket` is not `Disabled` and Mist is available, otherwise to `MountainIPCInvoke`; `NodeDeferred` falls back to Cocoon on `undefined` or on error. Mountain-owned native prefixes (`nativeHost`, `window`, `nativeDialog`, `dialog`) are pinned to `Mountain` by `_ResolveTierForRoute` even when `TierIPC`/`TierNativeHost` is `Node`, so environment paths, OS properties/color scheme, native dialogs and window zoom never get Cocoon's `null`; Node-tier application channels keep routing to Cocoon.
 * - Every Mountain and Cocoon request goes through the `MountainDispatch` seam (`Transport/MountainDispatch.ts`): the default `TauriMountainDispatch` sends `MountainIPCInvoke` via `RequestWithCorrelation`, while a service constructed with `CreategRPCMountainDispatch(client)` (`Service/gRPCChannelClient.ts`) sends the same methods through `Vine.RendererService.Call`/`Notify`; stubs, tiers, routing and file-system shaping are shared. An abort signal, cancellation token or timeout rejects with `CancelledError`.
 * - Emits no `console.*` output; tracing uses `performance.mark`/`performance.measure` and the buffered `RenderDevLog` sink in dev builds.
 * - `registerChannel` is a no-op; `dispose()` clears the channel cache; `InitializeWebSocket(port, secret)` delegates to `MistWebSocketTransport.Initialize`.
 * - Tiers and the renderer transport are read once from the single Route record (`../Configuration/Route.js`): `TierOf(WindRoute, Name)` supplies every `Tier*` value (generated `Utility/Tier.ts` defaults merged with the resolved manifest environment), the route prefix → tier capability table is the generated `ChannelRouteTier` mirror (`../IPC/ChannelRouteMap.js`, projected from Common's `Route::Tier`), and `SelectTransport(WindRoute)` decides whether the legacy `sky://` event bridge (`ChannelEventBridge`) is active; vanilla workbench routes retire it and `listen` traces `legacy-events-retired`.
 *
 * ## Limits
 *
 * - Tier selection and transport selection read the Route record once at module load and cannot change at runtime.
 * - Cocoon receives the correlation id but does not honour cancellation yet.
 * - `readFile` and `read` results on file-system channels are reshaped for the workbench; other channel results pass through unchanged.
 * - A `listen` event with no `ChannelEventBridge` wire and no `readFileStream` reader returns a no-op disposable and records a `listen-miss` trace mark.
 */

export * from "./TauriMainProcessService/Dispatch.js";

export * from "./TauriMainProcessService/Service.js";
