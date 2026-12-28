/**
 * Options for watching file/directory changes
 */

export default interface Interface {

	/** Whether to watch recursively (for directories) */
	readonly recursive: boolean;

	/** Glob patterns excluded from the watch (VS Code `FileSystemProvider.watch` contract) */
	readonly excludes?: readonly string[];

	/** Whether to watch for file creation */
	readonly exclusive?: boolean;
}
