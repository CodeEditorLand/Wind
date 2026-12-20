/**
 * # Wind/Source/Types/Interface/ISandboxConfiguration.ts: sandbox configuration payload and its workspace descriptor.
 *
 * @module Types/Interface/ISandboxConfiguration
 *
 * @see {@link Types/Interface/ProcessEnvironment} Related environment interface
 * @category Interface
 *
 * ## Contract
 *
 * - `ISandboxConfiguration` carries optional `readonly`, `userEnv`, `zoomLevel` and `workspace` fields plus any additional host-specific key.
 * - `Workspace` names the opened folder by `id`, `uri` and `name`.
 *
 * ## Limits
 *
 * - Interface only; no field is guaranteed to be present by the type.
 */

import type { ProcessEnvironment } from "./ProcessEnvironment.js";

/**
 * Descriptor for the workspace folder the host opened.
 */
export interface Workspace {

	/** Stable identifier of the workspace. */
	id: string;

	/** URI of the workspace root. */
	uri: string;

	/** Display name of the workspace. */
	name: string;
}

/**
 * Configuration payload the host hands to the sandbox.
 */
export interface ISandboxConfiguration {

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
