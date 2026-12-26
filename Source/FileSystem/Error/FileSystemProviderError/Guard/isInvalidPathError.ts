/**
 * Check if an error is an InvalidPathError
 */

import InvalidPathError from "../Class/InvalidPathError.js";

export default (error: unknown): error is InvalidPathError => {

	return error instanceof InvalidPathError;
};
