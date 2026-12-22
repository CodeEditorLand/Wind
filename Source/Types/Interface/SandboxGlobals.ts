/**
 * # Wind/Source/Types/Interface/SandboxGlobals.ts: the `window.vscode` surface exposed to the workbench.
 *
 * @module Types/Interface/SandboxGlobals
 *
 * @see {@link Types/Interface/IPCRenderer} IPC renderer interface
 * @see {@link Types/Interface/IPCMessagePort} Message port interface
 * @see {@link Types/Interface/WebFrame} Web frame interface
 * @see {@link Types/Interface/SandboxNodeProcess} Node process interface
 * @see {@link Types/Interface/SandboxContext} Sandbox context interface
 * @see {@link Types/Interface/WebUtils} Web utils interface
 * @category Interface
 *
 * ## Contract
 *
 * - Aggregates `ipcRenderer`, `ipcMessagePort`, `webFrame`, `process`, `context` and `webUtils` as readonly members.
 *
 * ## Limits
 *
 * - Interface only; it names the members without defining their behaviour.
 */

import type { IPCMessagePort } from "./IPCMessagePort.js";

import type { IPCRenderer } from "./IPCRenderer.js";

import type { SandboxContext } from "./SandboxContext.js";

import type { SandboxNodeProcess } from "./SandboxNodeProcess.js";

import type { WebFrame } from "./WebFrame.js";

import type { WebUtils } from "./WebUtils.js";

/**
 * Complete set of globals installed on `window.vscode`.
 */
export interface SandboxGlobals {

	/** Channel-based IPC surface. */
	readonly ipcRenderer: IPCRenderer;

	/** MessagePort acquisition surface for the extension host handshake. */
	readonly ipcMessagePort: IPCMessagePort;

	/** Zoom control surface. */
	readonly webFrame: WebFrame;

	/** Node-like process information. */
	readonly process: SandboxNodeProcess;

	/** Configuration accessors. */
	readonly context: SandboxContext;

	/** File path helpers. */
	readonly webUtils: WebUtils;
}
