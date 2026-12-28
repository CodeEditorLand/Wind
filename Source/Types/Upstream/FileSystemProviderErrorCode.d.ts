/**
 * Authored declarations for the upstream `vs/platform/files/common/files.js`
 * runtime module consumed by Wind. Rest compiles the upstream JavaScript
 * without emitting declarations for this module, so Wind declares only the
 * error-token surface it imports.
 */

export declare enum FileSystemProviderErrorCode {

	FileExists = "EntryExists",

	FileNotFound = "EntryNotFound",

	FileNotADirectory = "EntryNotADirectory",

	FileIsADirectory = "EntryIsADirectory",

	FileExceedsStorageQuota = "EntryExceedsStorageQuota",

	FileTooLarge = "EntryTooLarge",

	FileWriteLocked = "EntryWriteLocked",

	NoPermissions = "NoPermissions",

	Unavailable = "Unavailable",

	Unknown = "Unknown",
}

export declare enum FileType {

	Unknown = 0,

	File = 1,

	Directory = 2,

	SymbolicLink = 64,
}

export declare function markAsFileSystemProviderError(
	error: Error,

	code: FileSystemProviderErrorCode,
): Error;

export declare function toFileSystemProviderErrorCode(
	error: Error | undefined | null,
): FileSystemProviderErrorCode;
