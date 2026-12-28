/**
 * Permission error
 */

import FileSystemProviderError from "./FileSystemProviderError.js";

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

export default class Class extends FileSystemProviderError {

	constructor(path: string, cause?: unknown) {
		super(
			`Permission denied: ${path}`,

			FileSystemErrorCode.NoPermissions,

			cause,
		);

		this._tag = "PermissionError";
	}
}
