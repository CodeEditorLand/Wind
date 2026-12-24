/** Read a host-object gRPC field (`globalThis.__LAND_HOST__`). */

export default (Key: string): string | undefined => {
	try {
		const Host = (
			globalThis as unknown as {
				__LAND_HOST__?: Record<string, unknown>;
			}
		).__LAND_HOST__;

		const Value = Host?.[Key];

		return typeof Value === "string" && Value.trim().length > 0
			? Value.trim()
			: undefined;
	} catch {
		return undefined;
	}
};
