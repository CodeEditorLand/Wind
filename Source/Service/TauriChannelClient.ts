/**
 * # Wind/Source/Service/TauriChannelClient.ts: R5 renderer `IMainProcessService` over Tauri IPC binary framing.
 *
 * @module Service/TauriChannelClient
 *
 * ## Contract
 *
 * - `ChannelFrameCommand` / `ChannelFrameEvent` are both
 *   `"MountainChannelFrame"`: the renderer sends one framed `VSBuffer` message
 *   as `invoke("MountainChannelFrame", { frame: number[] })` or coalesces the
 *   frames sent in one turn into one compact
 *   `invoke("MountainChannelFrame", { batch: string })` (base64 of big-endian
 *   length-prefixed concatenated frames); Mountain replies with
 *   `{ frame?: number[] }` for a single frame or `{ batch?: string }` for a
 *   batch (every produced reply frame in request order), and pushes frames
 *   through the `"MountainChannelFrame"` Tauri event `{ frame: number[] }` in
 *   arrival order.
 * - `CreateTauriChannelProtocol(Options)` returns an `IProtocol`-shaped object
 *   (`send(message)`, `onMessage(listener)`, `dispose()`) carrying vanilla
 *   `VSBuffer` frames: `send` copies the frame and queues it for the current
 *   turn; a microtask seals one frame onto the legacy `{ frame }` wire and two
 *   or more frames onto one `{ batch }` invoke. A returned `{ frame }` /
 *   `{ batch }` and every pushed event frame are delivered to listeners as
 *   `VSBuffer`-shaped messages in order. Pending frames are bounded by
 *   `TAURI_COALESCE_MAX_ITEMS` / `TAURI_COALESCE_MAX_BYTES` and in-flight
 *   invokes by `TAURI_OUTBOUND_QUEUE_CAPACITY`; a frame over the byte limit or
 *   a full pending queue is refused with a `TauriChannel backpressure:` Error
 *   from `send`. Invoke/listen failures are traced with `performance.mark`,
 *   never thrown from a callback.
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
 *   `@tauri-apps/api/event` `listen`; a host without Tauri traces
 *   `missing-invoke` and drops the frame, never rejects the renderer boot.
 * - Frames sent in different turns are separate invokes and Mountain may run
 *   them concurrently; frames within one batch are processed in arrival order
 *   with per-frame handler awaits.
 */

export * from "./TauriChannelClient/Value.js";

export * from "./TauriChannelClient/Type.js";

export * from "./TauriChannelClient/Function.js";
