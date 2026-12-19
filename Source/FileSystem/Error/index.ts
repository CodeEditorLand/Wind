/**
 * # Wind/Source/FileSystem/Error/index.ts: barrel for FileSystem error classes and type guards.
 *
 * @module FileSystem/Error
 *
 * @category Error
 *
 * ## Contract
 *
 * - Re-exports the error classes (`FileSystemProviderError`, `FileNotFoundError`, `FileExistsError`, `PermissionError`, `InvalidPathError`, `NotSupportedError`, `UnknownFileSystemError`), `toFileSystemProviderError`, and the `is*Error` guards from `FileSystemProviderError.ts`.
 *
 * ## Limits
 *
 * - Barrel only; error construction and guard logic live in `FileSystemProviderError.ts`.
 */

export {
	FileSystemProviderError,
	FileNotFoundError,
	FileExistsError,
	PermissionError,
	InvalidPathError,
	NotSupportedError,
	UnknownFileSystemError,
	toFileSystemProviderError,
	isFileSystemProviderError,
	isFileNotFoundError,
	isFileExistsError,
	isPermissionError,
	isInvalidPathError,
	isNotSupportedError,
	isUnknownFileSystemError,
} from "./FileSystemProviderError.js";
