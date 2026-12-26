/**
 * Check if an error is a FileExistsError
 */

import FileExistsError from "../Class/FileExistsError.js";

export default (error: unknown): error is FileExistsError => {

	return error instanceof FileExistsError;
};
