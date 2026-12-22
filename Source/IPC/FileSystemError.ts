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

/** VS Code `FileSystemProviderErrorCode` token names (values, not keys). */
export interface FileSystemErrorMark {

	readonly name: string;

	readonly code: string;

	readonly fileOperationResult: number;
}

/** Classify a Mountain error message, or `null` when it is not a filesystem error. */
export function ClassifyFileSystemError(
	Message: string,
): FileSystemErrorMark | null {

	if (
		Message.includes("No such file or directory") ||
		Message.includes("ENOENT") ||
		Message.includes("not found")
	) {
		return {
			code: "FileNotFound",

			fileOperationResult: 1,

			name: "EntryNotFound (FileSystemError)",
		};
	}

	if (Message.includes("Permission denied") || Message.includes("EACCES")) {
		return {
			code: "NoPermissions",

			fileOperationResult: 6,

			name: "NoPermissions (FileSystemError)",
		};
	}

	if (Message.includes("File exists") || Message.includes("EEXIST")) {
		return {
			code: "FileExists",

			fileOperationResult: 4,

			name: "EntryExists (FileSystemError)",
		};
	}

	return null;
}

/** Stamp the classified filesystem error fields on `Cause` (or a string error). */
export function MarkFileSystemError<T>(Cause: T): T {

	const Message: string =
		Cause instanceof Error
			? Cause.message
			: typeof Cause === "string"
				? Cause
				: String(Cause);

	const Mark = ClassifyFileSystemError(Message);

	if (Mark === null) {
		return Cause;
	}

	const Wrapped: any = Cause instanceof Error ? Cause : new Error(Message);

	Wrapped.name = Mark.name;

	Wrapped.code = Mark.code;

	Wrapped.fileOperationResult = Mark.fileOperationResult;

	return Wrapped as T;
}
