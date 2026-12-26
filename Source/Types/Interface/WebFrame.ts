/**
 * # Wind/Source/Types/Interface/WebFrame.ts: zoom-level control surface mirrored from VS Code's `webFrame`.
 *
 * @module Types/Interface/WebFrame
 *
 * @category Interface
 *
 * ## Contract
 *
 * - `setZoomLevel(level)` applies a zoom level to the workbench document.
 *
 * ## Limits
 *
 * - Interface only; it exposes no zoom read-back.
 */

/**
 * Zoom control surface exposed as `window.vscode.webFrame`.
 */
export default interface Interface {

	/** Apply `level` as the document zoom level. */
	readonly setZoomLevel: (level: number) => void;
}
