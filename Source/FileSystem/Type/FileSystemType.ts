/**
 * # Wind/Source/FileSystem/Type/FileSystemType.ts: FileSystem interfaces, error class and error codes matching VS Code's provider shapes.
 *
 * @module FileSystem/Type/FileSystemType
 *
 * @category Type
 *
 * ## Contract
 *
 * - Declares `IStat`, `IFileWriteOptions`, `IWatchOptions`, `IDisposable`, `IFileSystemProvider`, `FileSystemError` and `FileSystemErrorCode`.
 * - `IFileSystemProvider` operates on `URI` objects; `watch` is optional; `stat` returns `IStat`; `mkdir` takes `{ recursive: boolean }` when options are supplied; `exists` probes a path; `rename` moves it to a new path; `renameFileAtomic` replaces an existing target unless `{ overwrite: false }`; `readBinary`/`writeBinary` move raw bytes; `realpath` resolves a path to its canonical `URI`.
 * - `FileSystemError` sets `name = "FileSystemError"` and exposes the supplied `FileSystemErrorCode` as `code`.
 * - `FileSystemErrorCode` is a string enum: `FileNotFound`, `FileExists`, `NoPermissions`, `InvalidPath`, `NotSupported`, `Unknown`.
 *
 * ## Limits
 *
 * - Declarations only apart from the `FileSystemError` constructor; no operation behaviour is defined here.
 */

// ============================================================================
// File Metadata Types
// ============================================================================

import type { FileType } from "./FileType.js";

import type { URI } from "./URI.js";

/** File metadata, matching VS Code's IStat shape. */
export interface IStat {

	/** Entry kind from `FileType`. */
	type: FileType;

	/** Creation time in milliseconds since the epoch. */
	ctime: number;

	/** Last modification time in milliseconds since the epoch. */
	mtime: number;

	/** Size in bytes. */
	size: number;

	/** Whether the entry is read-only. */
	readonly?: boolean;

	/** Optional POSIX permission bits. */
	permissions?: number;
}

// ============================================================================
// File Write Options
// ============================================================================

/**
 * Options for writing to files
 */
export interface IFileWriteOptions {

	/** If true, create the file if it doesn't exist */
	readonly create: boolean;

	/** If true, overwrite existing file */
	readonly overwrite: boolean;
}

// ============================================================================
// Watch Options
// ============================================================================

/**
 * Options for watching file/directory changes
 */
export interface IWatchOptions {

	/** Whether to watch recursively (for directories) */
	readonly recursive: boolean;

	/** Whether to watch for file creation */
	readonly exclusive?: boolean;
}

// ============================================================================
// Disposable
// ============================================================================

/**
 * Disposable resource (e.g., file watcher)
 */
export interface IDisposable {

	/** Dispose of the resource */
	readonly dispose: () => void | Promise<void>;
}

// ============================================================================
// File System Provider Interface
// ============================================================================

/**
 * VSCode-like file system provider interface
 * Provides methods for file and directory operations
 */
export interface IFileSystemProvider {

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
	 * @returns Promise that resolves when write is complete
	 */
	writeBinary: (uri: URI, content: Uint8Array) => Promise<void>;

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

// ============================================================================
// Error Types
// ============================================================================

/**
 * Base error type for file system operations
 */
export class FileSystemError extends Error {

	constructor(
		message: string,

		public readonly code: FileSystemErrorCode,
	) {
		super(message);

		this.name = "FileSystemError";
	}
}

/**
 * Error codes for file system operations
 */
export enum FileSystemErrorCode {

	/** File not found */
	FileNotFound = "FileNotFound",

	/** File already exists */
	FileExists = "FileExists",

	/** Permission denied */
	NoPermissions = "NoPermissions",

	/** Invalid file path or URI */
	InvalidPath = "InvalidPath",

	/** Operation not supported */
	NotSupported = "NotSupported",

	/** Unknown error */
	Unknown = "Unknown",
}
