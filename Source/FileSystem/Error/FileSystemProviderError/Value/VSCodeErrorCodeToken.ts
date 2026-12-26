/**
 * Map Wind's `FileSystemErrorCode` to the exact string VS Code's enum uses.
 * VS Code's `toFileSystemProviderErrorCode` (`vs/platform/files/common/files.ts:863`)
 * extracts the token from `error.name` and switches on `'EntryNotFound'`,
 * `'EntryExists'`, etc. - NOT the enum key names. Our enum uses the key-like
 * values (`"FileNotFound"`, `"FileExists"`); translate here so the name we
 * emit matches what VS Code parses back.
 */

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

const Value: Record<FileSystemErrorCode, string> = {

	[FileSystemErrorCode.FileNotFound]: "EntryNotFound",

	[FileSystemErrorCode.FileExists]: "EntryExists",

	[FileSystemErrorCode.NoPermissions]: "NoPermissions",

	[FileSystemErrorCode.InvalidPath]: "Unknown",

	[FileSystemErrorCode.NotSupported]: "Unknown",

	[FileSystemErrorCode.Unknown]: "Unknown",
};

export default Value;
