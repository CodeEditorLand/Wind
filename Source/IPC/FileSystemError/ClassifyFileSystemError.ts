/** Classify a Mountain error message, or `null` when it is not a filesystem error. */

import { FileSystemProviderErrorCode } from "@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/platform/files/common/files.js";

import type FileSystemErrorMark from "./FileSystemErrorMark.js";

export default (Message: string): FileSystemErrorMark | null => {

	if (
		Message.includes("No such file or directory") ||
		Message.includes("ENOENT") ||
		Message.includes("not found")
	) {
		return {
			code: "FileNotFound",

			fileOperationResult: 1,

			name: `${FileSystemProviderErrorCode.FileNotFound} (FileSystemError)`,
		};
	}

	if (Message.includes("Permission denied") || Message.includes("EACCES")) {
		return {
			code: "NoPermissions",

			fileOperationResult: 6,

			name: `${FileSystemProviderErrorCode.NoPermissions} (FileSystemError)`,
		};
	}

	if (Message.includes("File exists") || Message.includes("EEXIST")) {
		return {
			code: "FileExists",

			fileOperationResult: 4,

			name: `${FileSystemProviderErrorCode.FileExists} (FileSystemError)`,
		};
	}

	return null;
};
