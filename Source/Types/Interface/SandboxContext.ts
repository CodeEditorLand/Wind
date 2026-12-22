/**
 * # Wind/Source/Types/Interface/SandboxContext.ts: accessors for the resolved sandbox configuration.
 *
 * @module Types/Interface/SandboxContext
 *
 * @category Interface
 *
 * ## Contract
 *
 * - `configuration()` and `resolveConfiguration()` both resolve to the `ISandboxConfiguration` payload.
 *
 * ## Limits
 *
 * - Interface only; caching and fetch mechanics belong to the implementation.
 */

import type { ISandboxConfiguration } from "./ISandboxConfiguration.js";

/**
 * Sandbox context exposing the host configuration payload.
 */
export interface SandboxContext {

	/** Resolve the sandbox configuration, reusing the cached copy when present. */
	readonly configuration: () => Promise<ISandboxConfiguration>;

	/** Alias for `configuration()`. */
	readonly resolveConfiguration: () => Promise<ISandboxConfiguration>;
}
