/**
 * # Wind/Test/NodeFirstInstallFallback.test.ts: preload install fallback keeps `window.vscode.context` complete.
 *
 * @module Test/NodeFirstInstallFallback
 *
 * ## Contract
 *
 * - `Fallback completes a partial window.vscode with safe context defaults`:
 *   a `window.vscode` carrying only `ipcRenderer`/`process` (the IPC shim's
 *   half-installed surface) keeps its identity and members, gains
 *   `context.resolveConfiguration`/`context.configuration` returning a safe
 *   configuration (`nls`, `colorScheme`, `product`, paths), gains
 *   `webFrame`/`webUtils`/`ipcMessagePort`, and `window.preloadGlobals` is no
 *   longer null.
 * - `Fallback preserves an existing context.resolveConfiguration`: a partial
 *   context keeps its own function and only gains the missing members.
 * - `Install installs safe context defaults on failure and retries later`: a
 *   rejected `ResolveConfiguration` leaves `polyfillInstalled` unset, the
 *   workbench can still `await window.vscode.context.resolveConfiguration()`,
 *   and a second `Install()` retries and replaces the surface with the real
 *   configuration.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `ResolveConfiguration`; no `/product.json` fetch, Tauri invoke or
 *   Mountain/Cocoon process is exercised.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const ResolveConfiguration = vi.fn();

vi.mock("../Source/Function/Install/Function/ResolveConfiguration.js", () => ({
	default: (...Args: unknown[]) => ResolveConfiguration(...Args),
}));

import Fallback from "../Source/Function/Install/Function/Fallback.js";

function FakeWindow(Extra: Record<string, unknown> = {}): any {

	return {
		postMessage: vi.fn(),

		...Extra,
	};
}

beforeEach(() => {
	vi.resetModules();

	ResolveConfiguration.mockReset();

	Object.defineProperty(globalThis, "navigator", {
		configurable: true,

		value: {
			platform: "Win32",

			userAgent: "Mozilla/5.0 Chrome/121.0.0.0 Safari/537.36",
		},

		writable: true,
	});

	(globalThis as any).window = FakeWindow();
});

describe("NodeFirst preload install fallback", () => {
	it("Fallback completes a partial window.vscode with safe context defaults", async () => {
		const IPCRenderer = { invoke: vi.fn() };

		const Process = { env: { A: "1" }, platform: "win32" };

		const VSCode = { ipcRenderer: IPCRenderer, process: Process };

		const Window = FakeWindow({
			preloadGlobals: null,

			vscode: VSCode,
		});

		(globalThis as any).window = Window;

		Fallback();

		expect(Window.vscode).toBe(VSCode);

		expect(Window.vscode.ipcRenderer).toBe(IPCRenderer);

		expect(Window.vscode.process).toBe(Process);

		expect(typeof Window.vscode.context.resolveConfiguration).toBe(
			"function",
		);

		expect(typeof Window.vscode.context.configuration).toBe("function");

		const Config: any = await Window.vscode.context.resolveConfiguration();

		expect(Window.vscode.context.configuration()).toBe(Config);

		expect(Config.nls).toEqual({ language: "en", messages: [] });

		expect(Config.colorScheme).toEqual({
			dark: true,

			highContrast: false,
		});

		expect(Config.product.nameShort).toBe("FIDDEE");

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

		expect(Config.profiles.home).toEqual({
			path: "/tmp.fiddee/User/profiles",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.id).toBe("__default__profile__");

		expect(typeof Window.vscode.webFrame.setZoomLevel).toBe("function");

		expect(Window.vscode.webFrame.getZoomLevel()).toBe(0);

		expect(typeof Window.vscode.webUtils.getPathForFile).toBe("function");

		expect(typeof Window.vscode.ipcMessagePort.acquire).toBe("function");

		expect(Window.preloadGlobals).not.toBeNull();

		expect(Window.preloadGlobals.configuration).toBe(Config);

		expect(Window.preloadGlobals.process).toBe(Process);

		expect(Window.preloadGlobals.ipcRenderer).toBe(IPCRenderer);
	});

	it("Fallback preserves an existing context.resolveConfiguration", async () => {
		const Resolve = vi.fn(async () => ({ custom: true }));

		const VSCode: any = {
			context: { resolveConfiguration: Resolve },

			ipcRenderer: { invoke: vi.fn() },

			process: { platform: "win32" },
		};

		const Window = FakeWindow({ vscode: VSCode });

		(globalThis as any).window = Window;

		Fallback();

		expect(Window.vscode).toBe(VSCode);

		expect(Window.vscode.context.resolveConfiguration).toBe(Resolve);

		await expect(
			Window.vscode.context.resolveConfiguration(),
		).resolves.toEqual({ custom: true });

		expect(typeof Window.vscode.context.configuration).toBe("function");
	});

	it("Install installs safe context defaults on failure and retries later", async () => {
		ResolveConfiguration.mockRejectedValueOnce(
			new Error("nativeHost returned null"),
		);

		ResolveConfiguration.mockResolvedValue({
			arch: "x64",

			platform: "win32",

			userEnv: { A: "1" },

			zoomLevel: 0,
		});

		const VSCode = {
			ipcRenderer: { invoke: vi.fn() },

			process: { platform: "win32" },
		};

		const Window = FakeWindow({ vscode: VSCode });

		(globalThis as any).window = Window;

		const { default: Install } =
			await import("../Source/Function/Install/Function/Install.js");

		await expect(Install()).resolves.toBeUndefined();

		expect(Window.polyfillInstalled).toBeUndefined();

		expect(Window.vscode).toBe(VSCode);

		expect(typeof Window.vscode.context.resolveConfiguration).toBe(
			"function",
		);

		expect(
			await Window.vscode.context.resolveConfiguration(),
		).toMatchObject({ nls: { language: "en", messages: [] } });

		expect(Window.preloadGlobals).not.toBeNull();

		await Install();

		expect(ResolveConfiguration).toHaveBeenCalledTimes(2);

		expect(Window.polyfillInstalled).toBe(true);

		expect(Window.vscode.process.platform).toBe("win32");

		expect(await Window.vscode.context.resolveConfiguration()).toEqual({
			arch: "x64",

			platform: "win32",

			userEnv: { A: "1" },

			zoomLevel: 0,
		});
	});
});
