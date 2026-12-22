/**
 * # Wind/Source/Types/Error/SandboxNotReadyError.ts: error thrown when the sandbox has not been initialized.
 *
 * @module Types/Error/SandboxNotReadyError
 *
 * @category Error
 *
 * ## Contract
 *
 * - `SandboxNotReadyError` is an `Error` with `_tag = "SandboxNotReadyError"` and the message `window.vscode is not initialized. Preload script not executed.`.
 *
 * ## Limits
 *
 * - Carries no host or timing information about the failed preload.
 */

/**
 * Error raised when `window.vscode` is accessed before the preload script runs.
 */
export class SandboxNotReadyError extends Error {

	/** Discriminant tag naming this error kind. */
	readonly _tag = "SandboxNotReadyError";

	constructor() {
		super("window.vscode is not initialized. Preload script not executed.");
	}
}
