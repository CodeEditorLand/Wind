/**
 * Base error class for file system provider operations.
 *
 * `name` MUST follow the `"<code> (FileSystemError)"` convention so that
 * VS Code's `toFileSystemProviderErrorCode` (in `vs/platform/files/common/files.ts`)
 * can recognise the error without requiring `instanceof FileSystemProviderError`
 * - Wind's class is a SEPARATE class from VS Code's (different module), so
 * the instanceof check fails and VS Code falls back to regex-matching `error.name`.
 * This name shape is VS Code's `markAsFileSystemProviderError()` contract.
 *
 * Without this, `mkdirp` and `validateWriteFile` treat missing-file/dir errors
 * as unknown and rethrow, surfacing as unhandled rejections like
 * `Unable to write file '.../output_<ts>/tasks.log' (Error: Failed to stat file ...)`.
 */

import VSCodeErrorCodeToken from "../Value/VSCodeErrorCodeToken.js";

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

export default class Class extends Error {

	/** Discriminator naming the concrete error subclass. */
	_tag: string;

	/** Wind error code supplied at construction. */
	readonly code: FileSystemErrorCode;

	constructor(message: string, code: FileSystemErrorCode, cause?: unknown) {
		super(message, cause ? { cause } : undefined);

		this.name = `${VSCodeErrorCodeToken[code] ?? "Unknown"} (FileSystemError)`;

		this._tag = "FileSystemProviderError";

		this.code = code;
	}
}
