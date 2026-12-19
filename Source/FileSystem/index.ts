/**
 * # Wind/Source/FileSystem/index.ts: public barrel for the FileSystem service, types and errors.
 *
 * @module FileSystem
 *
 * @category Service
 *
 * ## Contract
 *
 * - Re-exports the default `FileSystemProvider` and `MountainCommands` from `Implementation/FileSystemProviderImplementation.js`.
 * - Re-exports the `FileSystemProviderService` interface type, the `FileSystemType.ts` types and `FileSystemErrorCode`, `FileType`, `URI`, and the error classes, guard functions and `toFileSystemProviderError` from `Error/FileSystemProviderError.js`.
 *
 * ## Limits
 *
 * - Barrel only; it defines no service logic.
 */

// ============================================================================
// Service
// ============================================================================

export {
	default as FileSystemProvider,
	MountainCommands,
} from "./Implementation/FileSystemProviderImplementation.js";

// ============================================================================
// Interface
// ============================================================================

export type { FileSystemProviderService } from "./Interface/FileSystemProvider.js";

// ============================================================================
// Types
// ============================================================================

export type {
	IDisposable,
	IFileSystemProvider,
	IFileWriteOptions,
	IStat,
	IWatchOptions,
} from "./Type/FileSystemType.js";

export { FileSystemErrorCode } from "./Type/FileSystemType.js";

export { FileType } from "./Type/FileType.js";

export { URI } from "./Type/URI.js";

// ============================================================================
// Errors
// ============================================================================

export {
	FileExistsError,
	FileNotFoundError,
	FileSystemProviderError,
	InvalidPathError,
	isFileExistsError,
	isFileNotFoundError,
	isFileSystemProviderError,
	isInvalidPathError,
	isNotSupportedError,
	isPermissionError,
	isUnknownFileSystemError,
	NotSupportedError,
	PermissionError,
	toFileSystemProviderError,
	UnknownFileSystemError,
} from "./Error/FileSystemProviderError.js";
