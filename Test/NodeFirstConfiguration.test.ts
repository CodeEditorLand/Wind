/**
 * # Wind/Test/NodeFirstConfiguration.test.ts: ResolveConfiguration tolerates null nativeHost/window results.
 *
 * @module Test/NodeFirstConfiguration
 *
 * ## Contract
 *
 * - When `nativeHost:getEnvironmentPaths` and `window:getZoom` resolve `null`
 *   (a Node-tier Mountain forwarding native calls to Cocoon) while
 *   `MountainGetWorkbenchConfiguration` still answers, `ResolveConfiguration`
 *   does not throw: paths keep their string defaults, `zoomLevel` is `0`, host
 *   process facts are still adopted, and the `?folder=` workspace is emitted.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `fetch`, `window.__TAURI_INTERNALS__.invoke` and `performance`; no
 *   Tauri host or Mountain process is exercised.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const RealPerformance = globalThis.performance;

const RealFetch = globalThis.fetch;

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

	delete (globalThis as any)._VSCODE_FILE_ROOT;

	delete (globalThis as any).window;

	delete (globalThis as any).__LAND_HOST__;

	vi.restoreAllMocks();
});

describe("NodeFirst ResolveConfiguration", () => {
	it("keeps string defaults when nativeHost paths and window zoom return null", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,

			status: 404,
		})) as unknown as typeof fetch;

		const Invoke = vi.fn(async (Command: string, Args?: any) => {
			if (Command === "MountainGetWorkbenchConfiguration") {
				return {
					VSCODE_CWD: "C:\\work",

					arch: "x64",

					execPath: "C:\\fiddee.exe",

					platform: "win32",

					userEnv: { FOO: "bar" },

					versions: { node: "22.0.0" },
				};
			}

			if (Args?.["method"] === "nativeHost:getEnvironmentPaths")

				return null;

			if (Args?.["method"] === "window:getZoom") return null;

			return undefined;
		});

		(globalThis as any).window = {
			__TAURI_INTERNALS__: { invoke: Invoke },

			location: {
				href: "http://localhost/?folder=C%3A%5Cwork%5Cproj",

				search: "?folder=C%3A%5Cwork%5Cproj",
			},
		};

		const { default: ResolveConfiguration } =
			await import("../Source/Function/Install/Function/ResolveConfiguration.js");

		const Config: any = await ResolveConfiguration();

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: "nativeHost:getEnvironmentPaths",

			params: [],
		});

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: "window:getZoom",

			params: [],
		});

		expect(Config.homeDir).toBe("/");

		expect(Config.tmpDir).toBe("/tmp");

		expect(Config.logsPath).toBe("/tmp.fiddee/logs");

		expect(Config.extensionsPath).toBe("/tmp.fiddee/extensions");

		expect(Config.profiles.profile.extensionsResource).toEqual({
			path: "/tmp.fiddee/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.settingsResource).toEqual({
			path: "/tmp.fiddee/User/settings.json",

			scheme: "vscode-userdata",
		});

		expect(Config.zoomLevel).toBe(0);

		expect(Config.platform).toBe("win32");

		expect(Config.arch).toBe("x64");

		expect(Config.execPath).toBe("C:\\fiddee.exe");

		expect(Config.cwd).toBe("C:\\work");

		expect(Config.userEnv).toMatchObject({ FOO: "bar", HOME: "/" });

		expect(Config.workspace.uri).toMatchObject({
			path: "/C:/work/proj",

			scheme: "file",
		});

		expect(Config.folderUri).toBeUndefined();
	});
});
