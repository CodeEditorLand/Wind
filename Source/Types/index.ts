/**
 * # Wind/Source/Types/index.ts: barrel re-exporting Wind's error classes, message types and sandbox interfaces.
 *
 * @module Types
 *
 * ## Contract
 *
 * - Re-exports the runtime error classes `SandboxNotReadyError`, `IPCChannelError` and `ConfigurationNotReadyError`.
 * - Re-exports the type-only `IPCMessage`, `IPCRendererEvent`, `IPCRenderer`, `IPCMessagePort`, `WebFrame`, `ProcessEnvironment`, `SandboxNodeProcess`, `SandboxContext`, `ISandboxConfiguration`, `Workspace`, `WebUtils` and `SandboxGlobals`.
 *
 * ## Limits
 *
 * - Barrel only; it defines no behaviour.
 */

// Error types (runtime classes) - each from their own file
export { SandboxNotReadyError } from "./Error/SandboxNotReadyError.js";

export { IPCChannelError } from "./Error/IPCChannelError.js";

export { ConfigurationNotReadyError } from "./Error/ConfigurationNotReadyError.js";

// Message types
export type { IPCMessage } from "./Type/IPCMessage.js";

export type { IPCRendererEvent } from "./Type/IPCRendererEvent.js";

// Interface types - all from individual files
export type { IPCRenderer } from "./Interface/IPCRenderer.js";

export type { IPCMessagePort } from "./Interface/IPCMessagePort.js";

export type { WebFrame } from "./Interface/WebFrame.js";

export type { ProcessEnvironment } from "./Interface/ProcessEnvironment.js";

export type { SandboxNodeProcess } from "./Interface/SandboxNodeProcess.js";

export type { SandboxContext } from "./Interface/SandboxContext.js";

export type {
	ISandboxConfiguration,
	Workspace,
} from "./Interface/ISandboxConfiguration.js";

export type { WebUtils } from "./Interface/WebUtils.js";

export type { SandboxGlobals } from "./Interface/SandboxGlobals.js";
