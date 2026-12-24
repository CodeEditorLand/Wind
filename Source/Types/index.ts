/**
 * # Wind/Source/Types/index.ts: barrel re-exporting Wind's error classes, message types and sandbox interfaces.
 *
 * @module Types
 *
 * ## Contract
 *
 * - Re-exports the runtime error classes `SandboxNotReadyError`, `IPCChannelError` and `ConfigurationNotReadyError` through the `Error` category router.
 * - Re-exports the type-only `IPCMessage`, `IPCRendererEvent`, `IPCRenderer`, `IPCMessagePort`, `WebFrame`, `ProcessEnvironment`, `SandboxNodeProcess`, `SandboxContext`, `ISandboxConfiguration`, `Workspace`, `WebUtils` and `SandboxGlobals` through the `Type` and `Interface` category routers.
 *
 * ## Limits
 *
 * - Barrel only; it defines no behaviour.
 */

export * from "./Error/index.js";

export * from "./Type/index.js";

export * from "./Interface/index.js";
