/** Read one renderer-injected global string (`window.__LAND_GRPC_*`). */

export default (Key: string): string | undefined => {

	try {
		const Value = (globalThis as unknown as Record<string, unknown>)[Key];

		return typeof Value === "string" && Value.trim().length > 0
			? Value.trim()

			: undefined;
	} catch {
		return undefined;
	}
};
