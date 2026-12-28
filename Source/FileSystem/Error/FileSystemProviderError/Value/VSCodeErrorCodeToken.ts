/**
 * Map Wind's `FileSystemErrorCode` to upstream VS Code's
 * `FileSystemProviderErrorCode` values. VS Code's
 * `toFileSystemProviderErrorCode` parses those token values from `error.name`;
 * importing the upstream enum keeps the token spellings owned by VS Code.
 */

import { FileSystemProviderErrorCode } from "@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/platform/files/common/files.js";

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

const Value: Record<FileSystemErrorCode, FileSystemProviderErrorCode> = {

	[FileSystemErrorCode.FileNotFound]:
		FileSystemProviderErrorCode.FileNotFound,

	[FileSystemErrorCode.FileExists]: FileSystemProviderErrorCode.FileExists,

	[FileSystemErrorCode.NoPermissions]:
		FileSystemProviderErrorCode.NoPermissions,

	[FileSystemErrorCode.InvalidPath]: FileSystemProviderErrorCode.Unknown,

	[FileSystemErrorCode.NotSupported]: FileSystemProviderErrorCode.Unknown,

	[FileSystemErrorCode.Unknown]: FileSystemProviderErrorCode.Unknown,
};

export default Value;
