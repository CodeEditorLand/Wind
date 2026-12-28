// Timed trace - wraps an async operation with start/end marks + measure.
// The build's trace bridge picks up the measure as a span with real duration.
// Production bundles fold `__DEV__` to false and run the operation untraced.
/** Mark the start and end of `MethodName` under `Tag`/`Label` and record a measure, rethrowing failures after marking them. */

export default async <T>(
	Tag: string,

	Label: string,

	MethodName: () => Promise<T>,
): Promise<T> => {

	if (!(typeof __DEV__ !== "undefined" && __DEV__)) {
		return MethodName();
	}

	const MarkName = `land:${Tag}:${Label}`;

	const StartMark = `${MarkName}:start`;

	try {
		performance.mark(StartMark);
	} catch {}

	try {
		const Result = await MethodName();

		try {
			performance.measure(MarkName, StartMark);
		} catch {}

		return Result;
	} catch (Error) {
		try {
			performance.mark(`${MarkName}:error`, {
				detail: { error: String(Error) },
			});
		} catch {}

		try {
			performance.measure(MarkName, StartMark);
		} catch {}

		throw Error;
	}
};

declare const __DEV__: boolean | undefined;
