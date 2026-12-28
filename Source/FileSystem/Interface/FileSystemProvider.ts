/**
 * # Wind/Source/FileSystem/Interface/FileSystemProvider.ts: service interface for FileSystemProvider operations.
 *
 * @module FileSystem/Interface/FileSystemProvider
 *
 * @see {@link FileSystem/Implementation/FileSystemProviderImplementation} Default implementation
 * @category Interface
 *
 * ## Contract
 *
 * - Every operation is plain async and takes URI strings; failures throw `FileSystemProviderError` subclasses whose `name` carries the VS Code error token.
 * - `readdir` resolves to `[name, FileType]` tuples; `stat` resolves to `{ type, size, ctime, mtime, permissions? }`; `mkdir` defaults `recursive` to `true` in the implementation; `exists` resolves to a boolean; `rename` moves a path; `renameFileAtomic` moves a path and replaces an existing target unless `overwrite` is `false`; `readBinary`/`writeBinary` move raw bytes over `file:readBinary`/`file:writeBinary`; `writeFile` and `writeBinary` honour `{ create, overwrite }` (omitted options default to create-and-overwrite); `realpath` resolves to the canonical URI string; `watch` registers a Mountain watcher and its disposable sends `file:unwatch`.
 *
 * ## Limits
 *
 * - Interface only; it defines no behaviour.
 */

import type {
	IDisposable,
	IFileSystemProvider,
	IWatchOptions,
} from "../Type/FileSystemType.js";

// ============================================================================
// Service Interface
// ============================================================================

/**
 * Service interface for FileSystemProvider operations.
 * Provides methods for file system operations via Tauri IPC to Mountain.
 */
export default interface Interface {

	/**
	 * The underlying IFileSystemProvider (URI-object API).
	 */
	readonly provider: IFileSystemProvider;

	/**
	 * Read file contents as binary data
	 * @param uri - URI of the file to read
	 * @returns Promise resolving to file contents as Uint8Array
	 * @throws FileSystemProviderError
	 */
	readonly readFile: (uri: string) => Promise<Uint8Array>;

	/**
	 * Write data to a file
	 * @param uri - URI of the file to write
	 * @param content - File content as Uint8Array
	 * @param options - Write options (create, overwrite)
	 * @returns Promise that resolves when write is complete
	 * @throws FileSystemProviderError
	 */
	readonly writeFile: (
		uri: string,

		content: Uint8Array,

		options?: { create?: boolean; overwrite?: boolean },
	) => Promise<void>;

	/**
	 * Read raw file contents as binary data (`file:readBinary`).
	 * @param uri - URI of the file to read
	 * @returns Promise resolving to the file bytes
	 * @throws FileSystemProviderError
	 */
	readonly readBinary: (uri: string) => Promise<Uint8Array>;

	/**
	 * Write raw bytes to a file (`file:writeBinary`).
	 * @param uri - URI of the file to write
	 * @param content - Raw bytes to write
	 * @param options - Write options (create, overwrite); omitted options
	 * default to create-and-overwrite
	 * @returns Promise that resolves when write is complete
	 * @throws FileSystemProviderError
	 */
	readonly writeBinary: (
		uri: string,

		content: Uint8Array,

		options?: { create?: boolean; overwrite?: boolean },
	) => Promise<void>;

	/**
	 * Delete a file or directory
	 * @param uri - URI of the file/directory to delete
	 * @returns Promise that resolves when deletion is complete
	 * @throws FileSystemProviderError
	 */
	readonly delete: (uri: string) => Promise<void>;

	/**
	 * Probe whether a file or directory exists
	 * @param uri - URI of the file/directory to probe
	 * @returns Promise resolving to `true` when the path exists
	 * @throws FileSystemProviderError
	 */
	readonly exists: (uri: string) => Promise<boolean>;

	/**
	 * Rename/move a file or directory
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @returns Promise that resolves when the rename is complete
	 * @throws FileSystemProviderError
	 */
	readonly rename: (source: string, destination: string) => Promise<void>;

	/**
	 * Rename/move a file or directory, optionally replacing an existing target
	 * (`file:renameFileAtomic`).
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @param options - `overwrite` defaults to `true`
	 * @returns Promise that resolves when the rename is complete
	 * @throws FileSystemProviderError
	 */
	readonly renameFileAtomic: (
		source: string,

		destination: string,

		options?: { overwrite?: boolean },
	) => Promise<void>;

	/**
	 * Resolve a path to its canonical URI (`file:realpath`).
	 * @param uri - URI of the path to canonicalize
	 * @returns Promise resolving to the canonical URI string
	 * @throws FileSystemProviderError
	 */
	readonly realpath: (uri: string) => Promise<string>;

	/**
	 * Copy a file or directory
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @returns Promise that resolves when copy is complete
	 * @throws FileSystemProviderError
	 */
	readonly copy: (source: string, destination: string) => Promise<void>;

	/**
	 * Move/rename a file or directory
	 * @param source - Source URI
	 * @param destination - Destination URI
	 * @returns Promise that resolves when move is complete
	 * @throws FileSystemProviderError
	 */
	readonly move: (source: string, destination: string) => Promise<void>;

	/**
	 * List directory contents
	 * @param uri - URI of the directory to read
	 * @returns Promise resolving to array of [name, FileType] tuples
	 * @throws FileSystemProviderError
	 */
	readonly readdir: (uri: string) => Promise<[string, number][]>;

	/**
	 * Create a directory
	 * @param uri - URI of the directory to create
	 * @param options - Options (e.g., recursive creation)
	 * @returns Promise that resolves when directory is created
	 * @throws FileSystemProviderError
	 */
	readonly mkdir: (
		uri: string,

		options?: { recursive?: boolean },
	) => Promise<void>;

	/**
	 * Remove a directory
	 * @param uri - URI of the directory to remove
	 * @returns Promise that resolves when directory is removed
	 * @throws FileSystemProviderError
	 */
	readonly rmdir: (uri: string) => Promise<void>;

	/**
	 * Get file/directory statistics
	 * @param uri - URI of the file/directory to stat
	 * @returns Promise resolving to file statistics
	 * @throws FileSystemProviderError
	 */
	readonly stat: (uri: string) => Promise<{
		type: number;

		size: number;

		ctime: number;

		mtime: number;

		permissions?: number;
	}>;

	/**
	 * Watch a file or directory for changes
	 * @param uri - URI to watch
	 * @param options - Watch options (`recursive` defaults to `true`)
	 * @returns Disposable whose `dispose()` sends `file:unwatch`
	 * @throws FileSystemProviderError
	 */
	readonly watch: (
		uri: string,

		options?: IWatchOptions,
	) => IDisposable;
}
