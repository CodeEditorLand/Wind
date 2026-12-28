/**
 * Invalid path error
 */

import FileSystemProviderError from "./FileSystemProviderError.js";

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

export default class Class extends FileSystemProviderError {

	constructor(path: string, cause?: unknown) {
		super(`Invalid path: ${path}`, FileSystemErrorCode.InvalidPath, cause);

		this._tag = "InvalidPathError";
	}
}
