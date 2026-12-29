/**
 * File exists error
 */

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

import FileSystemProviderError from "./FileSystemProviderError.js";

export default class Class extends FileSystemProviderError {
	constructor(path: string, cause?: unknown) {
		super(
			`File already exists: ${path}`,

			FileSystemErrorCode.FileExists,

			cause,
		);

		this._tag = "FileExistsError";
	}
}
