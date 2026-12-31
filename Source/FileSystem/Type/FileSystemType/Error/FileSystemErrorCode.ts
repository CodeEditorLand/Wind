/**
 * Error codes for file system operations
 */

enum ErrorFileSystemErrorCode {
	/** File not found */
	FileNotFound = "FileNotFound",

	/** File already exists */
	FileExists = "FileExists",

	/** Permission denied */
	NoPermissions = "NoPermissions",

	/** Invalid file path or URI */
	InvalidPath = "InvalidPath",

	/** Operation not supported */
	NotSupported = "NotSupported",

	/** Unknown error */
	Unknown = "Unknown",
}

export default ErrorFileSystemErrorCode;
