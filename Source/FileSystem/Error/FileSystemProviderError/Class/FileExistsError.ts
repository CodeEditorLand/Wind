/**
 * File exists error
 */

import FileSystemProviderError from "./FileSystemProviderError.js";

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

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
