/**
 * # Wind/Test/Preload.test.ts: `window.vscode` preload surface gate.
 *
 * @module Test/Preload
 *
 * ## Contract
 *
 * - `installs window.vscode on a Tauri host and dispatches land-preload-ready`:
 *   `window.vscode` has exactly `context`, `ipcMessagePort`, `ipcRenderer`,
 *   `process`, `webFrame`, `webUtils`; `land-preload-ready` is dispatched once;
 *   one `RenderDevLog` invoke tagged `preload-shim` is sent.
 * - `installs nothing on a non-Tauri host`: `window.vscode` stays undefined and
 *   no `land-preload-ready` event is dispatched.
 * - `ipcRenderer.invoke forwards to Tauri invoke`: one positional argument is
 *   passed through as the invoke argument.
 * - `ipcRenderer.on/once/removeListener track subscriptions by identity`: `on`
 *   delivers `(event, payload)`, `once` disposes before running and delivers
 *   the payload, `removeListener` calls the unlisten handle.
 * - `process, webFrame and webUtils expose the documented browser surface`:
 *   `platform` maps `MacIntel` -> `darwin`, `versions.chrome` parses the user
 *   agent, `cwd()` is `/`, `setZoomLevel` writes `--zoom-level`, and
 *   `getPathForFile` returns `file://<name>`.
 * - `context.configuration adopts the host configuration`: `platform`, `arch`,
 *   `userEnv`, `versions` and `VSCODE_CWD` from
 *   `mountain_get_workbench_configuration` update `process`, and the result is
 *   cached.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Fakes `window`, `navigator`, `document` and mocks `@tauri-apps/api/core`
 *   and `@tauri-apps/api/event`; no real Tauri host or MessagePort handshake is
 *   exercised.
 * - Each test resets the module registry so `IsTauri` is re-evaluated.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CoreInvoke = vi.fn(
	async (Command: string, _Args?: unknown): Promise<unknown> => {
		if (Command === "mountain_get_workbench_configuration") {
			return {
				VSCODE_CWD: "/work",

				arch: "arm64",

				platform: "linux",

				userEnv: { LAND: "1" },

				versions: { node: "22.0.0" },
			};
		}

		return undefined;
	},
);

const ListenHandlers: {

	channel: string;

	handler: (Event: { payload: unknown }) => void;

	unlisten: ReturnType<typeof vi.fn>;
}[] = [];

vi.mock("@tauri-apps/api/core", () => ({
	invoke: (Command: string, _Args?: unknown) => CoreInvoke(Command, _Args),
}));

vi.mock("@tauri-apps/api/event", () => ({
	emit: vi.fn(async () => undefined),

	listen: vi.fn(
		async (
			Channel: string,

			Handler: (Event: { payload: unknown }) => void,
		) => {
			const Unlisten = vi.fn();

			ListenHandlers.push({
				channel: Channel,
				handler: Handler,
				unlisten: Unlisten,
			});

			return Unlisten;
		},
	),
}));

const Dispatch = vi.fn();

const PostMessage = vi.fn();

const SetProperty = vi.fn();

function InstallHost(Tauri: boolean): void {

	(globalThis as any).window = {
		...(Tauri ? { __TAURI__: { core: { invoke: CoreInvoke } } } : {}),

		dispatchEvent: Dispatch,

		postMessage: PostMessage,
	};

	Object.defineProperty(globalThis, "navigator", {
		configurable: true,

		value: {
			platform: "MacIntel",

			userAgent: "Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36",
		},

		writable: true,
	});

	(globalThis as any).document = {
		documentElement: { style: { setProperty: SetProperty } },
	};
}

async function LoadPreload(): Promise<void> {

	vi.resetModules();

	await import("../Source/Preload.js");
}

beforeEach(() => {
	Dispatch.mockClear();

	PostMessage.mockClear();

	SetProperty.mockClear();

	CoreInvoke.mockClear();

	ListenHandlers.length = 0;

	InstallHost(true);
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("Wind preload", () => {
	it("installs window.vscode on a Tauri host and dispatches land-preload-ready", async () => {
		await LoadPreload();

		const Vscode = (globalThis as any).window.vscode;

		expect(Vscode).toBeDefined();

		expect(Object.keys(Vscode).sort()).toEqual([
			"context",

			"ipcMessagePort",

			"ipcRenderer",

			"process",

			"webFrame",

			"webUtils",
		]);

		expect(Dispatch).toHaveBeenCalledTimes(1);

		expect(Dispatch.mock.calls[0]?.[0]?.type).toBe("land-preload-ready");

		expect(CoreInvoke).toHaveBeenCalledWith(
			"RenderDevLog",

			expect.objectContaining({ Tag: "preload-shim" }),
		);
	});

	it("installs nothing on a non-Tauri host", async () => {
		InstallHost(false);

		await LoadPreload();

		expect((globalThis as any).window.vscode).toBeUndefined();

		expect(Dispatch).not.toHaveBeenCalled();
	});

	it("ipcRenderer.invoke forwards to Tauri invoke", async () => {
		await LoadPreload();

		const Vscode = (globalThis as any).window.vscode;

		await Vscode.ipcRenderer.invoke("MountainIPCInvoke", { method: "m" });

		expect(CoreInvoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: "m",
		});
	});

	it("ipcRenderer.on/once/removeListener track subscriptions by identity", async () => {
		await LoadPreload();

		const Vscode = (globalThis as any).window.vscode;

		const Listener = vi.fn();

		Vscode.ipcRenderer.on("chan", Listener);

		await vi.waitFor(() => expect(ListenHandlers.length).toBe(1));

		const Event = { payload: "p" };

		ListenHandlers[0]?.handler(Event);

		expect(Listener).toHaveBeenCalledWith(Event, "p");

		const OnceListener = vi.fn();

		Vscode.ipcRenderer.once("once:chan", OnceListener);

		await vi.waitFor(() => expect(ListenHandlers.length).toBe(2));

		ListenHandlers[1]?.handler({ payload: "once-payload" });

		expect(OnceListener).toHaveBeenCalledWith(
			{ payload: "once-payload" },

			"once-payload",
		);

		expect(ListenHandlers[1]?.unlisten).toHaveBeenCalled();

		Vscode.ipcRenderer.removeListener("chan", Listener);

		expect(ListenHandlers[0]?.unlisten).toHaveBeenCalled();
	});

	it("process, webFrame and webUtils expose the documented browser surface", async () => {
		await LoadPreload();

		const Vscode = (globalThis as any).window.vscode;

		expect(Vscode.process.platform).toBe("darwin");

		expect(Vscode.process.versions.chrome).toBe("120");

		expect(Vscode.process.cwd()).toBe("/");

		Vscode.webFrame.setZoomLevel(1.5);

		expect(SetProperty).toHaveBeenCalledWith("--zoom-level", "1.5");

		expect(Vscode.webUtils.getPathForFile({ name: "a.txt" })).toBe(
			"file://a.txt",
		);
	});

	it("context.configuration adopts the host configuration", async () => {
		await LoadPreload();

		const Vscode = (globalThis as any).window.vscode;

		const Config = await Vscode.context.configuration();

		expect(Config.platform).toBe("linux");

		expect(Vscode.process.platform).toBe("linux");

		expect(Vscode.process.arch).toBe("arm64");

		expect(Vscode.process.env).toEqual({ LAND: "1" });

		expect(Vscode.process.versions.node).toBe("22.0.0");

		expect(Vscode.process.cwd()).toBe("/work");

		const CallsBefore = CoreInvoke.mock.calls.length;

		await Vscode.context.resolveConfiguration();

		expect(CoreInvoke.mock.calls.length).toBe(CallsBefore);
	});
});
