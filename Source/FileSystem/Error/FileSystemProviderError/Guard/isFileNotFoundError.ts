/**
 * Check if an error is a FileNotFoundError
 */

import FileNotFoundError from "../Class/FileNotFoundError.js";

export default (
	error: unknown,
): error is FileNotFoundError => {
	return error instanceof FileNotFoundError;
};
