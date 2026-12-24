/**
 * # Wind/Source/FileSystem/Type/index.ts: barrel for FileSystem value types and interfaces.
 *
 * @module FileSystem/Type
 *
 * @category Type
 *
 * ## Contract
 *
 * - Re-exports `FileType`, `URI`, the type-only `IStat`, `IFileWriteOptions`, `IWatchOptions`, `IDisposable`, `IFileSystemProvider` and `FileSystemError`, and the `FileSystemErrorCode` value from the `FileSystemType` hierarchy.
 *
 * ## Limits
 *
 * - Barrel only; definitions live in `FileType.ts`, `URI.ts` and `FileSystemType/`.
 */

export { default as FileType } from "./FileType.js";

export { default as URI } from "./URI.js";

export type { default as IStat } from "./FileSystemType/Interface/IStat.js";

export type { default as IFileWriteOptions } from "./FileSystemType/Interface/IFileWriteOptions.js";

export type { default as IWatchOptions } from "./FileSystemType/Interface/IWatchOptions.js";

export type { default as IDisposable } from "./FileSystemType/Interface/IDisposable.js";

export type { default as IFileSystemProvider } from "./FileSystemType/Interface/IFileSystemProvider.js";

export type { default as FileSystemError } from "./FileSystemType/Error/FileSystemError.js";

export { default as FileSystemErrorCode } from "./FileSystemType/Error/FileSystemErrorCode.js";
