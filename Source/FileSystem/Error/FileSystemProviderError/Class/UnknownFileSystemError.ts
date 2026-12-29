/**
 * Unknown file system error
 */

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

import FileSystemProviderError from "./FileSystemProviderError.js";

export default class Class extends FileSystemProviderError {
	constructor(message: string, cause?: unknown) {
		super(
			`Unknown file system error: ${message}`,

			FileSystemErrorCode.Unknown,

			cause,
		);

		this._tag = "UnknownFileSystemError";
	}
}
