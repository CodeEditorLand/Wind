/**
 * # Wind/Source/Types/Interface/WebUtils.ts: file-path helper surface exposed to the sandbox.
 *
 * @module Types/Interface/WebUtils
 *
 * @category Interface
 *
 * ## Contract
 *
 * - `getPathForFile(file)` returns a string path for a `File` selected in the workbench.
 *
 * ## Limits
 *
 * - Interface only; it does not guarantee the returned string is a host filesystem path.
 */

/**
 * File path helpers exposed as `window.vscode.webUtils`.
 */
export default interface Interface {

	/** Resolve a display path for `file`. */
	readonly getPathForFile: (file: File) => string;
}
