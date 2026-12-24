/**
 * # Wind/Source/FileSystem/Error/index.ts: barrel for FileSystem error classes and type guards.
 *
 * @module FileSystem/Error
 *
 * @category Error
 *
 * ## Contract
 *
 * - Re-exports the error classes (`FileSystemProviderError`, `FileNotFoundError`, `FileExistsError`, `PermissionError`, `InvalidPathError`, `NotSupportedError`, `UnknownFileSystemError`), `toFileSystemProviderError`, and the `is*Error` guards from the `FileSystemProviderError` hierarchy.
 *
 * ## Limits
 *
 * - Barrel only; error construction and guard logic live under `FileSystemProviderError/`.
 */

export * from "./FileSystemProviderError/Class.js";

export * from "./FileSystemProviderError/Guard.js";

export * from "./FileSystemProviderError/Conversion.js";
