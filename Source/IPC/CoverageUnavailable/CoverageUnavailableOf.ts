/** Normalize a raw Mountain rejection into a typed coverage-gap error when it matches. */

import CoverageUnavailableError from "./CoverageUnavailableError.js";

import ParseCoverageUnavailable from "./ParseCoverageUnavailable.js";

export default (Cause: unknown): CoverageUnavailableError | null => {

	if (Cause instanceof CoverageUnavailableError) return Cause;

	const Message =
		Cause instanceof Error
			? Cause.message
			: typeof Cause === "string"
				? Cause
				: undefined;

	if (Message === undefined) return null;

	const Report = ParseCoverageUnavailable(Message);

	return Report === null
		? null
		: new CoverageUnavailableError(Report, Message);
};
