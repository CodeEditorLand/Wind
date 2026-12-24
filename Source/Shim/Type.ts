/**
 * # Wind/Source/Shim/Type.ts: shared types for the Land Shim decision engine and redirect bus.
 *
 * @module Wind/Shim/Type
 *
 * ## Contract
 *
 * - `ShimLevel` enumerates the five build-time activation levels: `None`, `Proxy`, `Replace`, `Own`, `Preempt`.
 * - `SwallowAction`, `RedirectTarget`, `SwallowRule`, `SwallowDecision`, `RedirectHandler`, `FlowDirection` and `ShimEvent` describe what the shim does with an intercepted IPC method.
 *
 * ## Limits
 *
 * - Declaration-only module; it defines no matching or routing logic.
 */

export type { default as ShimLevel } from "./Type/ShimLevel.js";

export type { default as SwallowAction } from "./Type/SwallowAction.js";

export type { default as RedirectTarget } from "./Type/RedirectTarget.js";

export type { default as SwallowRule } from "./Type/SwallowRule.js";

export type { default as SwallowDecision } from "./Type/SwallowDecision.js";

export type { default as RedirectHandler } from "./Type/RedirectHandler.js";

export type { default as FlowDirection } from "./Type/FlowDirection.js";

export type { default as ShimEvent } from "./Type/ShimEvent.js";
