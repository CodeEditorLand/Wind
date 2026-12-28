/**
 * Base error type for file system operations
 */

import FileSystemErrorCode from "./FileSystemErrorCode.js";

export default class Class extends Error {

	constructor(
		message: string,

		public readonly code: FileSystemErrorCode,
	) {
		super(message);

		this.name = "FileSystemError";
	}
}
