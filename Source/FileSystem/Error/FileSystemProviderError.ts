/**
 * # Wind/Source/FileSystem/Error/FileSystemProviderError.ts: typed FileSystem errors whose `name` matches VS Code's provider-error token.
 *
 * @module FileSystem/Error/FileSystemProviderError
 *
 * @category Error
 *
 * ## Contract
 *
 * - `FileSystemProviderError(message, code, cause?) -> FileSystemProviderError`: sets `name` to `${token} (FileSystemError)` via `VsCodeErrorCodeToken` (`FileNotFound -> EntryNotFound`, `FileExists -> EntryExists`, `NoPermissions -> NoPermissions`, others -> `Unknown`), plus `_tag` and `code`.
 * - Each subclass (`FileNotFoundError`, `FileExistsError`, `PermissionError`, `InvalidPathError`, `NotSupportedError`, `UnknownFileSystemError`) fixes its message prefix, code and `_tag`.
 * - `toFileSystemProviderError(error, context, contextValue?) -> FileSystemProviderError`: returns an existing `FileSystemProviderError` unchanged, otherwise infers a subclass from lowercase message tokens (`not found`/`no such`, `exists`, `permission`/`denied`, `invalid`/`malformed`) or wraps as `UnknownFileSystemError` with `${context} (${contextValue}): ${message}`.
 * - `is*Error` guards check `instanceof` the matching class.
 *
 * ## Limits
 *
 * - Message-based inference can misclassify; only `FileSystemProviderError` instances are recognised without inspecting the message.
 * - Original error details survive only as `cause`.
 */

export * from "./FileSystemProviderError/Class.js";

export * from "./FileSystemProviderError/Guard.js";

export * from "./FileSystemProviderError/Conversion.js";
