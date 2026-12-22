/**
 * # Wind/Source/Types/Error/ConfigurationNotReadyError.ts: error thrown when the sandbox configuration has not been resolved.
 *
 * @module Types/Error/ConfigurationNotReadyError
 *
 * @category Error
 *
 * ## Contract
 *
 * - `ConfigurationNotReadyError` is an `Error` with `_tag` set to `"ConfigurationNotReadyError"` and the fixed message `Configuration not yet resolved from preload`.
 *
 * ## Limits
 *
 * - Carries no configuration source, retry hint or underlying cause.
 */

/**
 * Error raised when configuration is read before the preload script resolves it.
 */
export class ConfigurationNotReadyError extends Error {

	/** Discriminant tag naming this error kind. */
	readonly _tag = "ConfigurationNotReadyError";

	constructor() {
		super("Configuration not yet resolved from preload");
	}
}
