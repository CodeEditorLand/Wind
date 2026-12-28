/**
 * Converts any thrown value into a `FileSystemProviderError`, returning an existing one unchanged and otherwise inferring the subclass from message keywords or falling back to `UnknownFileSystemError`.
 * @param error - Error to convert
 * @param context - Additional context (e.g., path, operation)
 * @param contextValue - Specific context value (e.g., actual path)
 * @returns FileSystemProviderError
 */

import FileExistsError from "../Class/FileExistsError.js";

import FileNotFoundError from "../Class/FileNotFoundError.js";

import FileSystemProviderError from "../Class/FileSystemProviderError.js";

import InvalidPathError from "../Class/InvalidPathError.js";

import PermissionError from "../Class/PermissionError.js";

import UnknownFileSystemError from "../Class/UnknownFileSystemError.js";

import isFileSystemProviderError from "../Guard/isFileSystemProviderError.js";

export default (
	error: unknown,

	context: string,

	contextValue?: string,
): FileSystemProviderError => {

	// Check if it's already a FileSystemProviderError
	if (isFileSystemProviderError(error)) {
		return error;
	}

	const message = error instanceof Error ? error.message : String(error);

	const fullMessage = contextValue
		? `${context} (${contextValue}): ${message}`
		: `${context}: ${message}`;

	// Try to infer error type from message
	const lowerMessage = message.toLowerCase();

	if (
		lowerMessage.includes("not found") ||
		lowerMessage.includes("no such")
	) {
		return new FileNotFoundError(contextValue ?? context, error);
	}

	if (
		lowerMessage.includes("already exists") ||
		lowerMessage.includes("exists")
	) {
		return new FileExistsError(contextValue ?? context, error);
	}

	if (
		lowerMessage.includes("permission") ||
		lowerMessage.includes("denied")
	) {
		return new PermissionError(contextValue ?? context, error);
	}

	if (
		lowerMessage.includes("invalid") ||
		lowerMessage.includes("malformed")
	) {
		return new InvalidPathError(contextValue ?? context, error);
	}

	return new UnknownFileSystemError(fullMessage, error);
};
