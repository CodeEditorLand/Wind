/**
 * Invalid path error
 */

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

import FileSystemProviderError from "./FileSystemProviderError.js";

export default class Class extends FileSystemProviderError {
	constructor(path: string, cause?: unknown) {
		super(`Invalid path: ${path}`, FileSystemErrorCode.InvalidPath, cause);

		this._tag = "InvalidPathError";
	}
}
