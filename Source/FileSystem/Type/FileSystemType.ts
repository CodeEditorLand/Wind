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
 * - `IFileSystemProvider` operates on `URI` objects; `watch` is optional; `stat` returns `IStat`; `mkdir` takes `{ recursive: boolean }` when options are supplied; `exists` probes a path; `rename` moves it to a new path; `renameFileAtomic` replaces an existing target unless `{ overwrite: false }`; `writeFile`/`writeBinary` take `IFileWriteOptions` (`create: false` refuses a missing target, `overwrite: false` refuses an existing one); `readBinary`/`writeBinary` move raw bytes; `realpath` resolves a path to its canonical `URI`.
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

export * from "./FileSystemType/Interface.js";

export * from "./FileSystemType/Error.js";
