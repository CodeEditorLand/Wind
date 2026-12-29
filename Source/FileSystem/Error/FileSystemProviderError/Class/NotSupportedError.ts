/**
 * Not supported error
 */

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

import FileSystemProviderError from "./FileSystemProviderError.js";

export default class Class extends FileSystemProviderError {
	constructor(operation: string, cause?: unknown) {
		super(
			`Operation not supported: ${operation}`,

			FileSystemErrorCode.NotSupported,

			cause,
		);

		this._tag = "NotSupportedError";
	}
}
