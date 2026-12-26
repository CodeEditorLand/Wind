/** Read one environment value without assuming `process` exists. */

export default (Key: string): string | undefined => {

	try {
		const Value = (
			globalThis as {
				process?: { env?: Record<string, string | undefined> };
			}
		).process?.env?.[Key]?.trim();

		return Value && Value.length > 0 ? Value : undefined;
	} catch {
		return undefined;
	}
};
