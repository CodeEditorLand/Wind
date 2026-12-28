/**
 * Unknown file system error
 */

import FileSystemProviderError from "./FileSystemProviderError.js";

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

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
