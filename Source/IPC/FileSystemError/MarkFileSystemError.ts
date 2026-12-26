/** Stamp the classified filesystem error fields on `Cause` (or a string error). */

import ClassifyFileSystemError from "./ClassifyFileSystemError.js";

export default <T>(Cause: T): T => {

	const Message: string =
		Cause instanceof Error
			? Cause.message
			: typeof Cause === "string"
				? Cause
				: String(Cause);

	const Mark = ClassifyFileSystemError(Message);

	if (Mark === null) {
		return Cause;
	}

	const Wrapped: any = Cause instanceof Error ? Cause : new Error(Message);

	Wrapped.name = Mark.name;

	Wrapped.code = Mark.code;

	Wrapped.fileOperationResult = Mark.fileOperationResult;

	return Wrapped as T;
};
