/**
 * Base error class for file system provider operations.
 *
 * The upstream `markAsFileSystemProviderError` names the error with the
 * `"<code> (FileSystemError)"` contract so VS Code's
 * `toFileSystemProviderErrorCode` recognises it without requiring `instanceof`
 * (Wind's class is a separate module from VS Code's).
 */

import {
	FileSystemProviderErrorCode,
	markAsFileSystemProviderError,
} from "@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/platform/files/common/files.js";

import VSCodeErrorCodeToken from "../Value/VSCodeErrorCodeToken.js";

import { FileSystemErrorCode } from "../../../Type/FileSystemType.js";

export default class Class extends Error {

	/** Discriminator naming the concrete error subclass. */
	_tag: string;

	/** Wind error code supplied at construction. */
	readonly code: FileSystemErrorCode;

	constructor(message: string, code: FileSystemErrorCode, cause?: unknown) {
		super(message, cause ? { cause } : undefined);

		markAsFileSystemProviderError(
			this,

			VSCodeErrorCodeToken[code] ?? FileSystemProviderErrorCode.Unknown,
		);

		this._tag = "FileSystemProviderError";

		this.code = code;
	}
}
