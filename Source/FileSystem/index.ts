/**
 * # Wind/Source/FileSystem/index.ts: public barrel for the FileSystem service, types and errors.
 *
 * @module FileSystem
 *
 * @category Service
 *
 * ## Contract
 *
 * - Re-exports the default `FileSystemProvider` from `Implementation/FileSystemProviderImplementation.js` and `MountainCommands` from `Implementation/MountainCommands.js`.
 * - Re-exports the `FileSystemProviderService` interface type, the `FileSystemType` types and `FileSystemErrorCode`, `FileType`, `URI`, and the error classes, guard functions and `toFileSystemProviderError` from the `Error/FileSystemProviderError` hierarchy.
 *
 * ## Limits
 *
 * - Barrel only; it defines no service logic.
 */

// ============================================================================
// Service
// ============================================================================

export { default as FileSystemProvider } from "./Implementation/FileSystemProviderImplementation.js";

export { default as MountainCommands } from "./Implementation/MountainCommands.js";

// ============================================================================
// Interface
// ============================================================================

export type { default as FileSystemProviderService } from "./Interface/FileSystemProvider.js";

// ============================================================================
// Types
// ============================================================================

export * from "./Type/index.js";

// ============================================================================
// Errors
// ============================================================================

export * from "./Error/FileSystemProviderError/Class.js";

export * from "./Error/FileSystemProviderError/Guard.js";

export * from "./Error/FileSystemProviderError/Conversion.js";
