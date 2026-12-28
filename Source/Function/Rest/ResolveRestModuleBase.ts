/**
 * # Wind/Source/Function/Rest/ResolveRestModuleBase.ts: runtime base URL for Rest's compiled `out/vs/base` modules
 *
 * @module Function/Rest/ResolveRestModuleBase
 *
 * ## Contract
 *
 * - `ResolveRestModuleBase(ExplicitBase?) -> string`: returns the base that a
 *   computed dynamic import appends `/common/buffer.js`,
 *   `/parts/ipc/common/ipc.js` or `/parts/ipc/common/ipc.net.js` to.
 * - Resolution order: the explicit argument, then
 *   `globalThis.__LAND_REST_BASE__`, then the webview location
 *   (`<origin>/Static/Application/vs/base`, where the packaged Tauri host and
 *   the browser shell serve the compiled Rest tree), then the repository
 *   layout relative to this module (`../../../../Rest/Target/Microsoft/VSCode/out/vs/base`
 *   from both `Source/Function/Rest` and `Target/Function/Rest`, which sit at
 *   the same depth under `Element/Wind`).
 * - Trailing slashes are stripped so callers can always join with `/`.
 *
 * ## Limits
 *
 * - Does not probe the file system: a missing Rest tree fails later in the
 *   caller's `import()`; the caller turns that into an explicit
 *   `<Transport> unavailable: ...` error naming the base it tried.
 */

/** Return `Value` without trailing slashes. */
function TrimBase(Value: string): string {
	return Value.replace(/\/+$/, "");
}

/** The module-relative repository base, or the plain relative fallback. */
function RepositoryBase(): string {
	const Relative =
		"../../../../Rest/Target/Microsoft/VSCode/out/vs/base";

	try {
		const ModuleURL = import.meta.url;

		if (typeof ModuleURL === "string" && ModuleURL.startsWith("file:")) {
			return new URL(Relative, ModuleURL).href;
		}
	} catch {
		/* fall through to the relative base */
	}

	return Relative;
}

/** Resolve the runtime base for Rest's compiled `out/vs/base` modules. */
export default function ResolveRestModuleBase(
	ExplicitBase?: string,
): string {
	if (typeof ExplicitBase === "string" && ExplicitBase.length > 0) {
		return TrimBase(ExplicitBase);
	}

	const GlobalBase = (globalThis as { __LAND_REST_BASE__?: unknown })
		.__LAND_REST_BASE__;

	if (typeof GlobalBase === "string" && GlobalBase.length > 0) {
		return TrimBase(GlobalBase);
	}

	if (
		typeof window !== "undefined" &&
		typeof document !== "undefined"
	) {
		const Origin =
			typeof location !== "undefined" &&
			typeof location.origin === "string" &&
			location.origin !== "null"
				? location.origin
				: "";

		return `${Origin}/Static/Application/vs/base`;
	}

	return RepositoryBase();
}
