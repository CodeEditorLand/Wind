/**
 * Check if an error is a NotSupportedError
 */

import NotSupportedError from "../Class/NotSupportedError.js";

export default (
	error: unknown,
): error is NotSupportedError => {
	return error instanceof NotSupportedError;
};
