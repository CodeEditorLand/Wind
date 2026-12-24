/**
 * Check if an error is an UnknownFileSystemError
 */

import UnknownFileSystemError from "../Class/UnknownFileSystemError.js";

export default (
	error: unknown,
): error is UnknownFileSystemError => {
	return error instanceof UnknownFileSystemError;
};
