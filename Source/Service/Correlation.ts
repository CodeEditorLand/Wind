/**
 * # Wind/Source/Service/Correlation.ts: sender half of IPC cancellation - mints correlation ids and emits `Cancel` envelopes.
 *
 * @module Service/Correlation
 *
 * ## Contract
 *
 * - `NextCorrelationID()` returns `wind-<salt>-<counter>`, monotonic within the document and salted once per document with four random bytes; it delegates to `Common/TypeScript/Function/Identity.ts` (`CreateCorrelationIDMint`).
 * - `RequestWithCorrelation(Invoke, Method, Params, Options)` sends `MountainIPCInvoke` with `correlationID` as a sibling of `method` and `params`, and rejects with `CancelledError` when `Options.Signal`, `Options.Token` or `Options.TimeoutMs` fires first.
 * - `RequestWithCancellation(CorrelationID, Options, Send, OnAbandon)` is the shared cancellation race both arms use: the Tauri arm passes `EmitCancel`, the gRPC arm (`Service/gRPCChannelClient.ts`) passes `RendererService.Cancel`; an already-cancelled caller sends nothing.
 * - `EmitCancel(Invoke, CorrelationID, Reason)` sends a `MountainIPCReceiveMessage` envelope carrying `channel: "wind"`, `Kind: "Cancel"`, `Type: "cancel"` and `Reason` through the shared Common `EmitCancel` owner, and never awaits or throws.
 * - A caller whose signal or token is already cancelled throws `CancelledError` without invoking the host.
 *
 * ## Limits
 *
 * - Only requests that pass through `RequestWithCorrelation` carry a correlation id; direct `MountainIPCInvoke` callers do not.
 * - Mountain's acknowledgement of a cancel is not observed; the caller's promise settles locally.
 * - `Sky/Source/Function/Sky/Bridge/Correlation.ts` mirrors these wire constants and envelopes and must change with this module; both tiers mint ids through the one Common `Identity` owner.
 *
 * Because: `correlationID` sits beside `method` and `params` so the handler's positional parameter array is untouched, and a per-document salt keeps a stale cancel from naming a fresh request after reload.
 */

export * from "./Correlation/Type.js";

export * from "./Correlation/Class.js";

export * from "./Correlation/Function.js";
