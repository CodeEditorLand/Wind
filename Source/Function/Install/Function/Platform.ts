/**
 * # Wind/Source/Function/Install/Function/Platform.ts: browser-observable host platform facts.
 *
 * @module Function/Install/Function/Platform
 *
 * ## Contract
 *
 * - `DetectPlatform(Nav?) -> "win32" | "darwin" | "linux" | "unknown"`: maps
 *   `navigator.platform` / `navigator.userAgent` (or an injected navigator-like
 *   object) to the Node platform identifier VS Code reads from
 *   `window.vscode.process.platform`. Tauri WebKit reports `MacIntel` on macOS,
 *   `Win32` on Windows and `Linux x86_64` on Linux.
 * - `DetectArch(Nav?) -> "arm64" | "x64" | "ia32" | "unknown"`: best-effort
 *   architecture from `userAgentData.architecture` or the user agent / platform
 *   hints. Mountain's `arch` always wins when it answers; this is only a
 *   fallback so a degraded boot does not expose `"web"`.
 * - `HostIsWindows(Nav?) -> boolean`: `DetectPlatform(Nav) === "win32"`, used
 *   for the default `userEnv.PATH` shape.
 *
 * ## Limits
 *
 * - Uses only what the webview exposes; Apple Silicon WKWebView user agents can
 *   still say `Intel Mac OS X`, so `DetectArch` is not authoritative and must
 *   not override a host-reported value.
 * - Returns `"unknown"` when nothing matches (SSR/Node with no navigator);
 *   callers should treat that as "host did not say", not as a real OS.
 */

/** Minimal navigator surface read by the detectors. */
export type NavigatorLike = {

	platform?: string;

	userAgent?: string;

	userAgentData?: { architecture?: string; platform?: string };
};

/** Read the ambient navigator when one exists. */
const AmbientNavigator = (): NavigatorLike | undefined => {

	try {
		return typeof navigator === "undefined"
			? undefined
			: (navigator as unknown as NavigatorLike);
	} catch {
		return undefined;
	}
};

/** Map browser-observable platform hints to a Node platform identifier. */
export const DetectPlatform = (Nav?: NavigatorLike): string => {

	const Source = Nav ?? AmbientNavigator();

	if (!Source) return "unknown";

	const Hint =
		`${Source.platform ?? ""} ${Source.userAgent ?? ""} ${Source.userAgentData?.platform ?? ""}`.toLowerCase();

	if (Hint.includes("win")) return "win32";

	if (
		Hint.includes("mac") ||
		Hint.includes("iphone") ||
		Hint.includes("ipad")
	)

		return "darwin";

	if (Hint.includes("linux") || Hint.includes("x11") || Hint.includes("cros"))

		return "linux";

	return "unknown";
};

/** Best-effort CPU architecture from browser-observable hints. */
export const DetectArch = (Nav?: NavigatorLike): string => {

	const Source = Nav ?? AmbientNavigator();

	if (!Source) return "unknown";

	const Hint =
		`${Source.userAgentData?.architecture ?? ""} ${Source.platform ?? ""} ${Source.userAgent ?? ""}`.toLowerCase();

	if (Hint.includes("arm64") || Hint.includes("aarch64")) return "arm64";

	if (Hint.includes("arm")) return "arm64";

	if (
		Hint.includes("x86_64") ||
		Hint.includes("x64") ||
		Hint.includes("win64") ||
		Hint.includes("wow64") ||
		Hint.includes("amd64") ||
		Hint.includes("intel")
	)

		return "x64";

	if (Hint.includes("i386") || Hint.includes("i686")) return "ia32";

	return "unknown";
};

/** Whether the browser-observable host is Windows. */
export const HostIsWindows = (Nav?: NavigatorLike): boolean =>
	DetectPlatform(Nav) === "win32";
