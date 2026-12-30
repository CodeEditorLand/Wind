/**
 * Read one renderer-injected global string (`window.__LAND_GRPC_*`).
 *
 * The `__LAND_GRPC_*` keys are frozen renderer wire globals produced by
 * Mountain's `WindowBuild`/`gRPCConfig.ts` and shared with Sky's bridge.
 * They are SCREAMING_SNAKE_CASE `__LAND_*` names preserved verbatim
 * (`GRPC` uppercase by convention); rename only with a coordinated
 * producer/consumer compatibility migration.
 */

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
