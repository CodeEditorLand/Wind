/**
 * # Wind/Test/Install.test.ts: install pipeline surface gate.
 *
 * @module Test/Install
 *
 * ## Contract
 *
 * - `Fallback uses window.legacyBridge when defined`: assigns it to
 *   `window.vscode` and returns.
 * - `Fallback installs the minimal shim only when vscode is undefined`: no-op
 *   `ipcRenderer` whose `invoke` resolves `{}`, `process.platform` `"web"`;
 *   an existing `window.vscode` is never replaced.
 * - `CreateProcess exposes browser-safe constants`: `platform`/`arch` `"web"`,
 *   `type` `"renderer"`, `execPath` `"/"`, `cwd()` `"/"`, `env` from
 *   `userEnv`, versions `node: "20.0.0"`, `electron: "0.0.0"`, `chrome` parsed
 *   from `navigator.userAgent`, no-op `on`, zeroed `getProcessMemoryInfo`,
 *   `shellEnv` `{}`.
 * - `Install single-flights, installs window.vscode and sets
 *   polyfillInstalled`: `window.vscode` has `ipcRenderer`/`process`/`context`/
 *   `webFrame`/`webUtils`/`ipcMessagePort`, `window.preloadGlobals` is set,
 *   `window.__WIND_PRELOAD_READY__` and `window.polyfillInstalled` are true, and
 *   a second `Install()` call does not re-run `ResolveConfiguration`.
 * - `Install falls back on failure, never rejects and retries later`: a failing
 *   `ResolveConfiguration` installs the `Fallback` shim, leaves
 *   `polyfillInstalled` unset, and a later call retries and succeeds.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `ResolveConfiguration` (so `/product.json` fetch, `window.location`
 *   and Tauri invoke polling are not exercised here) and fakes `window`,
 *   `navigator` and `MessageChannel`.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const ResolveConfiguration = vi.fn();

vi.mock("../Source/Function/Install/Function/ResolveConfiguration.js", () => ({
	ResolveConfiguration: (...Args: unknown[]) => ResolveConfiguration(...Args),
}));

import { CreateProcess } from "../Source/Function/Install/Function/CreateProcess.js";
import { Fallback } from "../Source/Function/Install/Function/Fallback.js";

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
			platform: "MacIntel",

			userAgent: "Mozilla/5.0 Chrome/121.0.0.0 Safari/537.36",
		},

		writable: true,
	});

	(globalThis as any).window = FakeWindow();
});

describe("Wind install pipeline", () => {
	it("Fallback uses window.legacyBridge when defined", () => {
		const Bridge = { tag: "legacy" };

		(globalThis as any).window = FakeWindow({ legacyBridge: Bridge });

		Fallback();

		expect((globalThis as any).window.vscode).toBe(Bridge);
	});

	it("Fallback installs the minimal shim only when vscode is undefined", async () => {
		(globalThis as any).window = FakeWindow();

		Fallback();

		const Vscode = (globalThis as any).window.vscode;

		expect(Vscode.process).toEqual({ platform: "web" });

		await expect(Vscode.ipcRenderer.invoke("any")).resolves.toEqual({});

		expect(() => Vscode.ipcRenderer.on("x", () => {})).not.toThrow();

		const Existing = { keep: true };

		(globalThis as any).window = FakeWindow({ vscode: Existing });

		Fallback();

		expect((globalThis as any).window.vscode).toBe(Existing);
	});

	it("CreateProcess exposes browser-safe constants", async () => {
		const Process = CreateProcess({ userEnv: { A: "1" } });

		expect(Process.platform).toBe("web");

		expect(Process.arch).toBe("web");

		expect(Process.type).toBe("renderer");

		expect(Process.execPath).toBe("/");

		expect(Process.cwd()).toBe("/");

		expect(Process.env).toEqual({ A: "1" });

		expect(Process.versions).toEqual({
			chrome: "121",

			electron: "0.0.0",

			node: "20.0.0",
		});

		expect(() => Process.on("exit", () => {})).not.toThrow();

		await expect(Process.getProcessMemoryInfo()).resolves.toEqual({
			private: 0,

			residentSet: 0,

			shared: 0,
		});

		await expect(Process.shellEnv()).resolves.toEqual({});
	});

	it("Install single-flights, installs window.vscode and sets polyfillInstalled", async () => {
		ResolveConfiguration.mockResolvedValue({
			arch: "arm64",

			platform: "darwin",

			userEnv: { X: "1" },
		});

		const Window = FakeWindow({ __IPC_RENDERER__: { tag: "ipc" } });

		(globalThis as any).window = Window;

		const { default: Install } = await import(
			"../Source/Function/Install/Function/Install.js"
		);

		await Install();

		expect(Window.vscode).toBeDefined();

		expect(Object.keys(Window.vscode).sort()).toEqual([
			"context",

			"ipcMessagePort",

			"ipcRenderer",

			"process",

			"webFrame",

			"webUtils",
		]);

		expect(Window.vscode.process.platform).toBe("web");

		expect(Window.vscode.process.env).toEqual({ X: "1" });

		expect(Window.vscode.ipcRenderer).toEqual({ tag: "ipc" });

		expect(Window.vscode.webUtils.getPathForFile({ name: "a.txt" })).toBe(
			"a.txt",
		);

		expect(Window.preloadGlobals).toBeDefined();

		expect(Window.preloadGlobals.process.env).toEqual({ X: "1" });

		expect(Window.__WIND_PRELOAD_READY__).toBe(true);

		expect(Window.polyfillInstalled).toBe(true);

		await Install();

		expect(ResolveConfiguration).toHaveBeenCalledTimes(1);
	});

	it("Install falls back on failure, never rejects and retries later", async () => {
		ResolveConfiguration.mockRejectedValueOnce(new Error("no host"));

		ResolveConfiguration.mockResolvedValue({
			arch: "arm64",

			platform: "linux",

			userEnv: {},
		});

		const Window = FakeWindow();

		(globalThis as any).window = Window;

		const { default: Install } = await import(
			"../Source/Function/Install/Function/Install.js"
		);

		await expect(Install()).resolves.toBeUndefined();

		expect(Window.polyfillInstalled).toBeUndefined();

		expect(Window.vscode?.process).toEqual({ platform: "web" });

		await Install();

		expect(ResolveConfiguration).toHaveBeenCalledTimes(2);

		expect(Window.polyfillInstalled).toBe(true);

		expect(Window.vscode.process.platform).toBe("web");

		expect(Window.vscode.context.configuration()).toEqual({
			arch: "arm64",

			platform: "linux",

			userEnv: {},
		});
	});
});
