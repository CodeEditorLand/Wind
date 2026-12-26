/**
 * # Wind/Source/Shim/QuickInputRedirect.ts: answers the swallowed `quickInput:*` IPC calls through the workbench QuickInput service.
 *
 * @module Wind/Shim/QuickInputRedirect
 *
 * ## Contract
 *
 * - `RegisterQuickInputRedirect() -> void` registers RedirectBus handlers for `quickInput:showQuickPick` and `quickInput:showInputBox`.
 * - `ShowQuickPick(Items, Options) -> Promise<unknown>` prefers `__CEL_SERVICES__.QuickInput.createQuickPick()`; it resolves the selected label (or the selected labels array when `canPickMany` is true), and `null` when dismissed. It falls back to `window.prompt` when the service is unavailable.
 * - `ShowInputBox(Options) -> Promise<unknown>` prefers `__CEL_SERVICES__.QuickInput.createInputBox()`; it resolves the entered string, and `undefined` when dismissed. The workbench input box receives `title`, `prompt`/placeholder, `value`, `valueSelection`/`ValueSelection` (only a non-negative integer `[start, end]` pair), `password`/`isPassword`, `step`, `totalSteps` and `ignoreFocusOut`. It falls back to `window.prompt` when the service is unavailable.
 * - `MUST NOT` throw from a handler: a missing service or a failed show falls back to the prompt path and then to the dismissed value.
 *
 * ## Limits
 *
 * - Does not implement the live `createQuickPick` / `createInputBox` session RPCs (`$createOrUpdate`, `$setItems`, `$show`, ...); those are extension-host main-thread calls that never reach Wind.
 * - Does not validate item or option shapes; fields are read through structural casts.
 * - The DOM `window.prompt` fallback is blocking and ignores title, step and validation options.
 *
 * Because: SwallowMap declares `quickInput:` as Native/Wind, so the workbench's quick-input IPC calls are swallowed before Mountain; without a RedirectBus handler they resolved `undefined` and no picker ever opened.
 */

export { default } from "./QuickInputRedirect/Function/RegisterQuickInputRedirect.js";

export * from "./QuickInputRedirect/Function.js";
