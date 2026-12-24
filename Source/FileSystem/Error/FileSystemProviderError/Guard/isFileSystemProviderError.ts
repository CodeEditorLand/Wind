/**
 * Check if an error is a FileSystemProviderError
 */

import FileSystemProviderError from "../Class/FileSystemProviderError.js";

export default (
	error: unknown,
): error is FileSystemProviderError => {
	return error instanceof FileSystemProviderError;
};
