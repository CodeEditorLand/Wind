/**
 * Options for watching file/directory changes
 */

export default interface Interface {

	/** Whether to watch recursively (for directories) */
	readonly recursive: boolean;

	/** Whether to watch for file creation */
	readonly exclusive?: boolean;
}
