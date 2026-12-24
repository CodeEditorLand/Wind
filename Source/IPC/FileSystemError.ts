/**
 * # Wind/Source/IPC/FileSystemError: classify a Mountain filesystem error message.
 *
 * @module Wind/IPC/FileSystemError
 *
 * ## Contract
 *
 * - `ClassifyFileSystemError(Message:string) -> FileSystemErrorMark | null`:
 *   maps a Mountain error string to the VS Code `FileSystemProviderError` shape
 *   (`name`, `code`, `fileOperationResult`) that `toFileSystemProviderErrorCode`
 *   understands; returns `null` when the message is not a filesystem error.
 * - `MarkFileSystemError(Error:unknown) -> unknown`: when `Error` (an `Error` or
 *   string) carries a filesystem message, stamps the classified `name` / `code`
 *   / `fileOperationResult` on it (creating an `Error` for a string) and returns
 *   it; otherwise returns the input unchanged.
 *
 * ## Limits
 *
 * - Only the three classes VS Code's `mkdirp` / `validateWriteFile` distinguish
 *   are recognised: not-found, permission, already-exists. Everything else is
 *   left untouched.
 *
 * Because: the binary IPC polyfill (Rest `IPCRenderer`) and the channel service
 * (Wind `TauriMainProcessService`) both relay raw Mountain strings to VS Code;
 * one classifier keeps the token names in one place instead of duplicating the
 * mapping in each relay.
 */

export type { default as FileSystemErrorMark } from "./FileSystemError/FileSystemErrorMark.js";

export { default as ClassifyFileSystemError } from "./FileSystemError/ClassifyFileSystemError.js";

export { default as MarkFileSystemError } from "./FileSystemError/MarkFileSystemError.js";
