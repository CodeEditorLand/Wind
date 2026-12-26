/**
 * Check if an error is a PermissionError
 */

import PermissionError from "../Class/PermissionError.js";

export default (error: unknown): error is PermissionError => {

	return error instanceof PermissionError;
};
