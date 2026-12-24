/**
 * # Wind/Source/Shim/IPCInterceptor.ts: gates Tauri `MountainIPCInvoke` calls through the SwallowMap and RedirectBus.
 *
 * @module Wind/Shim/IPCInterceptor
 *
 * ## Contract
 *
 * - When `Gate.IsEnabled` is false, `createInterceptedInvoke` returns the original invoke unchanged and `Intercept` forwards to it.
 * - Only `command === "MountainIPCInvoke"` with a non-empty `args.method` is intercepted; every other command passes through.
 * - `SWALLOW` honours the decision's `redirectTo`: `Wind`/`Sky` route to `RedirectBus` (rejecting with an explicit error when no handler is registered instead of resolving `undefined`), `Mountain` forwards to the original invoke, and `Cocoon` forwards through the original invoke as `cocoon:request` with `[method, params]`; `MIXED` routes to `RedirectBus` and fires the original without awaiting it; `DISCARD` returns `null`; `PASSTHROUGH` and any unknown action call the original.
 * - The `SwallowMap.decide` call receives the intercepted `params` array, so a rule's parameter-aware condition sees the arguments.
 *
 * ## Limits
 *
 * - Reads only `args.method` and `args.params`; all other invoke arguments are forwarded untouched.
 */

export { default as Intercept } from "./IPCInterceptor/Intercept.js";

export { default as createInterceptedInvoke } from "./IPCInterceptor/createInterceptedInvoke.js";
