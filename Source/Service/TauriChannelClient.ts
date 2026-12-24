/**
 * # Wind/Source/Service/TauriChannelClient.ts: R5 renderer `IMainProcessService` over Tauri IPC binary framing.
 *
 * @module Service/TauriChannelClient
 *
 * ## Contract
 *
 * - `ChannelFrameCommand` / `ChannelFrameEvent` are both
 *   `"MountainChannelFrame"`: the renderer sends one framed `VSBuffer` message
 *   as `invoke("MountainChannelFrame", { frame: number[] })`; Mountain replies
 *   with `{ frame?: number[] }` (or pushes frames through the
 *   `"MountainChannelFrame"` Tauri event `{ frame: number[] }`).
 * - `CreateTauriChannelProtocol(Options)` returns an `IProtocol`-shaped object
 *   (`send(message)`, `onMessage(listener)`, `dispose()`) carrying vanilla
 *   `VSBuffer` frames: `send` invokes `ChannelFrameCommand` with
 *   `frame: Array.from(message.buffer)`; a returned `{ frame }` and every
 *   pushed event frame are delivered to listeners as `VSBuffer`-shaped
 *   messages. Invoke/listen failures are traced with `performance.mark`, never
 *   thrown into the caller.
 * - `CreateTauriChannelClient(Options)` dynamically imports the vanilla
 *   `IPCClient` and `VSBuffer` from Rest's compiled tree and returns
 *   `{ getChannel(name), registerChannel(name, channel), dispose(), protocol }`:
 *   the renderer `IMainProcessService`/`ChannelClient` over the Tauri IPC
 *   binary framing, used by vanilla workbench routes (`Route.Transport =
 *   TauriIPC|TauriChannel`, `Workbench != Sky`).
 * - `MUST` select this renderer only through `SelectTransport(Route)`:
 *   `MainProcessService === "TauriChannelClient"`; the legacy `Sky` workbench
 *   keeps `TauriMainProcessService` and `TauriEvents` keeps the legacy bridge.
 * - `MUST` preserve the vanilla wire format: the first frame is the serialized
 *   client `ctx`, followed by `ChannelClient` request frames and
 *   `ChannelServer` response/event frames (`ipc.js` `RequestType`/`ResponseType`
 *   VQL serialization) - no Wind-private framing.
 *
 * ## Limits
 *
 * - Mountain's R5 branch must implement the matching `MountainChannelFrame`
 *   Tauri command and event; this module defines and tests the renderer half
 *   against a fake Mountain server using the vanilla `ChannelServer`.
 * - `Invoke`/`Listen` default to `window.__TAURI__.core.invoke` and
 *   `@tauri-apps/api/event` `listen`; a host without Tauri leaves calls pending
 *   (traced), never rejects the renderer boot.
 */

export * from "./TauriChannelClient/Value.js";

export * from "./TauriChannelClient/Type.js";

export * from "./TauriChannelClient/Function.js";
