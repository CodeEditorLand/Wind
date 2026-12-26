/**
 * Disposable resource (e.g., file watcher)
 */

export default interface Interface {

	/** Dispose of the resource */
	readonly dispose: () => void | Promise<void>;
}
