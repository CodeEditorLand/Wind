/**
 * # Wind/Source/IPC/ChannelStub.ts: hydrates the static stub table for channels with no Mountain handler.
 *
 * @module Wind/IPC/ChannelStub
 *
 * ## Contract
 *
 * - `StubChannels` is `HydrateStub(StubRows)` from the generated `ChannelStubMap.ts`, exposing one record per channel id with one member per workbench-invoked method.
 * - Stub shapes avoid `undefined` on arrays, tuples, objects and settled Promises so callers can call `.map`/`.forEach`/`.then` or destructure directly.
 *
 * ## Limits
 *
 * - Stub methods are inert and never reach Mountain; the rows are authored in `Common/Configuration/Source/IPC/ChannelStub.rs` and must be regenerated there.
 *
 * Because: both `Service/TauriMainProcessService.ts` and Sky's `Polyfill/IPC/Renderer/Shim.ts` read the same table.
 */

import { HydrateStub, StubRows } from "./ChannelStubMap.js";

/** Hydrated stub records keyed by channel id and method name. */
const Value: Record<string, Record<string, unknown>> = HydrateStub(StubRows);

export default Value;
