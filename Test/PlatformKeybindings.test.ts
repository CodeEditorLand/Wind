/**
 * # Wind/Test/PlatformKeybindings.test.ts: per-OS platform facts survive a missing host configuration.
 *
 * @module Test/PlatformKeybindings
 *
 * ## Contract
 *
 * - `DetectPlatform` maps `MacIntel` -> `darwin`, `Win32` -> `win32`,
 *   `Linux x86_64` -> `linux`; `DetectArch` maps arm64/x86_64 hints.
 * - `ResolveConfiguration` keeps a Mountain-reported `platform`/`arch` when it
 *   answers, and when Mountain omits them (or fails) derives `darwin`/`win32`/
 *   `linux` from the webview navigator instead of leaving them absent; the
 *   default `userEnv.PATH` follows the derived host OS.
 * - `CreateProcess` exposes the navigator-derived platform/arch when the
 *   configuration carries none, never `"web"` on a real host OS; a
 *   host-reported value still wins.
 * - `SafeConfiguration` and `Fallback` expose navigator-derived
 *   `platform`/`arch` (macOS fallback is `darwin`, not `"web"`/`"win32"`).
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `navigator`, `window`, `fetch` and `performance`; no Tauri host or
 *   Mountain process is exercised, and VS Code's own `platform.js` is not
 *   loaded (it reads `window.vscode.process.platform`, which these tests pin).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const RealFetch = globalThis.fetch;

const RealPerformance = globalThis.performance;

const RealNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

const RealWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

/** Install a navigator-like global for one test. */
const SetNavigator = (Nav: Record<string, unknown>): void => {

	Object.defineProperty(globalThis, "navigator", {
		configurable: true,

		value: Nav,

		writable: true,
	});
};

beforeEach(() => {
	vi.resetModules();

	delete (globalThis as any)._VSCODE_FILE_ROOT;

	delete (globalThis as any).__LAND_HOST__;

	Object.defineProperty(globalThis, "performance", {
		configurable: true,

		value: { mark: () => {}, now: () => 0 },

		writable: true,
	});
});

afterEach(() => {
	globalThis.fetch = RealFetch;

	Object.defineProperty(globalThis, "performance", {
		configurable: true,

		value: RealPerformance,

		writable: true,
	});

	if (RealNavigator)

		Object.defineProperty(globalThis, "navigator", RealNavigator);

	else delete (globalThis as any).navigator;

	if (RealWindow) Object.defineProperty(globalThis, "window", RealWindow);

	else delete (globalThis as any).window;

	delete (globalThis as any)._VSCODE_FILE_ROOT;

	delete (globalThis as any).__LAND_HOST__;

	vi.restoreAllMocks();
});

/** Webview navigator fixtures for the three desktop platforms. */
const HOSTS = [
	{

		Arch: "arm64",

		Name: "darwin",

		Nav: {
			platform: "MacIntel",

			userAgent:
				"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)",

			// WKWebView user agents say "Intel Mac OS X" even on Apple Silicon;
			// userAgentData is the only reliable arm hint when present.
			userAgentData: { architecture: "arm", platform: "macOS" },
		},
	},

	{

		Arch: "x64",

		Name: "win32",

		Nav: {
			platform: "Win32",

			userAgent:
				"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0",
		},
	},

	{

		Arch: "x64",

		Name: "linux",

		Nav: {
			platform: "Linux x86_64",

			userAgent:
				"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko)",
		},
	},
] as const;

describe("Wind platform detection", () => {
	it("maps navigator.platform/userAgent to Node platform ids", async () => {
		const { DetectPlatform, DetectArch } =
			await import("../Source/Function/Install/Function/Platform.js");

		expect(DetectPlatform(HOSTS[0].Nav)).toBe("darwin");

		expect(DetectPlatform(HOSTS[1].Nav)).toBe("win32");

		expect(DetectPlatform(HOSTS[2].Nav)).toBe("linux");

		expect(DetectPlatform({})).toBe("unknown");

		expect(DetectArch(HOSTS[0].Nav)).toBe("arm64");

		expect(DetectArch(HOSTS[1].Nav)).toBe("x64");

		expect(
			DetectArch({ userAgentData: { architecture: "arm" } } as any),
		).toBe("arm64");
	});
});

describe("Wind ResolveConfiguration platform facts", () => {
	/** Load ResolveConfiguration with a Mountain invoke that returns `HostConfig`. */
	const Resolve = async (HostConfig: unknown) => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,

			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			__TAURI_INTERNALS__: {
				invoke: vi.fn(async (Command: string, Args?: any) => {
					if (Command === "MountainGetWorkbenchConfiguration")

						return HostConfig;

					if (Args?.["method"] === "nativeHost:getEnvironmentPaths")

						return {
							homeDir: "/home/tester",
							tmpDir: "/tmp",
							userDataDir: "/home/tester/.fiddee",
						};

					if (Args?.["method"] === "window:getZoom") return 0;

					return undefined;
				}),
			},

			location: { href: "http://localhost/", search: "" },
		};

		const { default: ResolveConfiguration } =
			await import("../Source/Function/Install/Function/ResolveConfiguration.js");

		return (await ResolveConfiguration()) as any;
	};

	for (const Host of HOSTS) {
		it(`derives ${Host.Name} when Mountain omits platform/arch`, async () => {
			SetNavigator(Host.Nav);

			const Config = await Resolve({ userEnv: {} });

			expect(Config.platform).toBe(Host.Name);

			expect(Config.arch).toBe(Host.Arch);

			expect(
				Config.userEnv.PATH.startsWith("C:\\Windows")
					? "win32"
					: "posix",
			).toBe(Host.Name === "win32" ? "win32" : "posix");
		});
	}

	it("keeps Mountain-reported platform/arch over navigator hints", async () => {
		SetNavigator(HOSTS[0].Nav);

		const Config = await Resolve({
			arch: "x64",

			platform: "win32",

			userEnv: {},
		});

		expect(Config.platform).toBe("win32");

		expect(Config.arch).toBe("x64");

		expect(Config.userEnv.PATH).toContain("C:\\Windows\\System32");
	});
});

describe("Wind CreateProcess platform facts", () => {
	for (const Host of HOSTS) {
		it(`exposes ${Host.Name} without a host configuration`, async () => {
			SetNavigator(Host.Nav);

			const { CreateProcess } =
				await import("../Source/Function/Install/Function/CreateProcess.js");

			const Process = CreateProcess({} as any);

			expect(Process.platform).toBe(Host.Name);

			expect(Process.arch).toBe(Host.Arch);
		});
	}

	it("prefers host-reported platform/arch", async () => {
		SetNavigator(HOSTS[0].Nav);

		const { CreateProcess } =
			await import("../Source/Function/Install/Function/CreateProcess.js");

		const Process = CreateProcess({
			arch: "ia32",
			platform: "linux",
		} as any);

		expect(Process.platform).toBe("linux");

		expect(Process.arch).toBe("ia32");
	});
});

describe("Wind degraded configuration platform facts", () => {
	it("SafeConfiguration and Fallback report darwin on a Mac webview", async () => {
		SetNavigator(HOSTS[0].Nav);

		const { default: SafeConfiguration } =
			await import("../Source/Function/Install/Function/SafeConfiguration.js");

		const Safe = SafeConfiguration() as any;

		expect(Safe.platform).toBe("darwin");

		expect(Safe.arch).toBe("arm64");

		(globalThis as any).window = {};

		const { default: Fallback } =
			await import("../Source/Function/Install/Function/Fallback.js");

		Fallback();

		const VSCode = (globalThis as any).window.vscode;

		expect(VSCode.process.platform).toBe("darwin");

		expect(VSCode.process.arch).toBe("arm64");

		expect((globalThis as any).window.preloadGlobals.process.platform).toBe(
			"darwin",
		);
	});
});
