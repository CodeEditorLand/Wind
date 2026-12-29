/**
 * File not found error
 */

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

import FileSystemProviderError from "./FileSystemProviderError.js";

export default class Class extends FileSystemProviderError {
	constructor(path: string, cause?: unknown) {
		super(
			`File not found: ${path}`,

			FileSystemErrorCode.FileNotFound,

			cause,
		);

		this._tag = "FileNotFoundError";
	}
}
