/**
 * # Wind/Source/FileSystem/Type/index.ts: barrel for FileSystem value types and interfaces.
 *
 * @module FileSystem/Type
 *
 * @category Type
 *
 * ## Contract
 *
 * - Re-exports `FileType`, `URI`, the type-only `IStat`, `IFileWriteOptions`, `IWatchOptions`, `IDisposable`, `IFileSystemProvider` and `FileSystemError`, and the `FileSystemErrorCode` value from `FileSystemType.ts`.
 *
 * ## Limits
 *
 * - Barrel only; definitions live in `FileType.ts`, `URI.ts` and `FileSystemType.ts`.
 */

export { FileType } from "./FileType.js";

export { URI } from "./URI.js";

export type {
	IStat,
	IFileWriteOptions,
	IWatchOptions,
	IDisposable,
	IFileSystemProvider,
	FileSystemError,
} from "./FileSystemType.js";

export { FileSystemErrorCode } from "./FileSystemType.js";
