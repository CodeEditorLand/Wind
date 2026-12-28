/**
 * Configuration payload the host hands to the sandbox.
 */

import type Workspace from "./Workspace.js";

import type ProcessEnvironment from "../ProcessEnvironment.js";

export default interface Interface {

	/** Whether the workspace is opened read-only. */
	readonly readonly?: boolean;

	/** Environment variables supplied to the sandbox. */
	readonly userEnv?: ProcessEnvironment;

	/** Initial zoom level of the workbench. */
	readonly zoomLevel?: number;

	/** Workspace folder descriptor. */
	readonly workspace?: Workspace;

	// Additional VSCode-specific config
	readonly [key: string]: unknown;
}
