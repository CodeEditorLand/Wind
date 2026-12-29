/**
 * Permission error
 */

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

import FileSystemProviderError from "./FileSystemProviderError.js";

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
