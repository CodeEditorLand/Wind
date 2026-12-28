/**
 * VSCode-like file system provider interface
 * Provides methods for file and directory operations
 */

import type IDisposable from "./IDisposable.js";

import type IFileWriteOptions from "./IFileWriteOptions.js";

import type IStat from "./IStat.js";

import type IWatchOptions from "./IWatchOptions.js";

import type FileType from "../../FileType.js";

import type URI from "../../URI.js";

export default interface Interface {

	// ============================================================================
	// File Operations
	// ============================================================================

	/**
	 * Read file contents as binary data
	 * @param uri - URI of the file to read
	 * @returns Promise resolving to file contents as Uint8Array
	 */
	readFile: (uri: URI) => Promise<Uint8Array>;

	/**
	 * Write data to a file
	 * @param uri - URI of the file to write
	 * @param content - File content as Uint8Array
	 * @param options - Write options (create, overwrite)
	 * @returns Promise that resolves when write is complete
	 */
	writeFile: (
		uri: URI,

		content: Uint8Array,

		options?: IFileWriteOptions,
	) => Promise<void>;

	/**
	 * Read raw file contents as binary data (`file:readBinary`).
	 * @param uri - URI of the file to read
	 * @returns Promise resolving to the file bytes
	 */
	readBinary: (uri: URI) => Promise<Uint8Array>;

	/**
	 * Write raw bytes to a file (`file:writeBinary`).
	 * @param uri - URI of the file to write
	 * @param content - Raw bytes to write
	 * @param options - Write options (create, overwrite); `create: false`
	 * refuses a missing target and `overwrite: false` refuses an existing one
	 * @returns Promise that resolves when write is complete
	 */
	writeBinary: (
		uri: URI,

		content: Uint8Array,

		options?: IFileWriteOptions,
	) => Promise<void>;

	/**
	 * Delete a file or directory
	 * @param uri - URI of the file/directory to delete
	 * @returns Promise that resolves when deletion is complete
	 */
	delete: (uri: URI) => Promise<void>;

	/**
	 * Probe whether a path exists without collapsing I/O errors to `false`.
	 * @param uri - URI of the file/directory to probe
	 * @returns Promise resolving to `true` when the path exists
	 */
	exists: (uri: URI) => Promise<boolean>;

	/**
	 * Rename/move a file or directory
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @returns Promise that resolves when the rename is complete
	 */
	rename: (source: URI, destination: URI) => Promise<void>;

	/**
	 * Rename/move a file or directory, optionally replacing an existing target
	 * (`file:renameFileAtomic`).
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @param options - `overwrite` defaults to `true`
	 * @returns Promise that resolves when the rename is complete
	 */
	renameFileAtomic: (
		source: URI,

		destination: URI,

		options?: { overwrite?: boolean },
	) => Promise<void>;

	/**
	 * Resolve a path to its canonical URI (`file:realpath`).
	 * @param uri - URI of the path to canonicalize
	 * @returns Promise resolving to the canonical URI
	 */
	realpath: (uri: URI) => Promise<URI>;

	/**
	 * Copy a file or directory
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @returns Promise that resolves when copy is complete
	 */
	copy: (source: URI, destination: URI) => Promise<void>;

	/**
	 * Move/rename a file or directory
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @returns Promise that resolves when move is complete
	 */
	move: (source: URI, destination: URI) => Promise<void>;

	// ============================================================================
	// Directory Operations
	// ============================================================================

	/**
	 * List directory contents
	 * @param uri - URI of the directory to read
	 * @returns Promise resolving to array of [name, FileType] tuples
	 */
	readdir: (uri: URI) => Promise<[string, FileType][]>;

	/**
	 * Create a directory
	 * @param uri - URI of the directory to create
	 * @param options - Options (e.g., recursive creation)
	 * @returns Promise that resolves when directory is created
	 */
	mkdir: (uri: URI, options?: { recursive: boolean }) => Promise<void>;

	/**
	 * Remove a directory
	 * @param uri - URI of the directory to remove
	 * @returns Promise that resolves when directory is removed
	 */
	rmdir: (uri: URI) => Promise<void>;

	// ============================================================================
	// Metadata Operations
	// ============================================================================

	/**
	 * Get file/directory statistics
	 * @param uri - URI of the file/directory to stat
	 * @returns Promise resolving to file statistics
	 */
	stat: (uri: URI) => Promise<IStat>;

	// ============================================================================
	// Watching (Optional)
	// ============================================================================

	/**
	 * Watch file/directory for changes
	 * @param uri - URI to watch
	 * @param options - Watch options
	 * @returns Disposable for stopping the watch
	 */
	watch?: (uri: URI, options: IWatchOptions) => IDisposable;
}
