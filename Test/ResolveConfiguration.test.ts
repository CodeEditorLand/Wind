/**
 * # Wind/Test/ResolveConfiguration.test.ts: sandbox configuration resolution gate.
 *
 * @module Test/ResolveConfiguration
 *
 * ## Contract
 *
 * - `Tauri mode adopts product.json, Mountain paths and the ?folder workspace`:
 *   `MountainIPCInvoke` (`Channel.NativeHostGetEnvironmentPaths`, `params: []`)
 *   supplies `builtinExtensionsPath`/`homeDir`/`logsPath`/`tmpDir`/
 *   `userDataDir`; `product.nameShort` comes from `/product.json`;
 *   `extensionsPath` is `<userDataDir>/extensions`; the default profile's
 *   `extensionsResource` is `<extensionsPath>/extensions.json` under
 *   `vscode-userdata`; `?folder=%2Fwork%2Fproj`
 *   yields a `workspace` (`uri: {scheme: "file", path: "/work/proj"}`) and no
 *   `folderUri`; `paths.devLog` becomes `window.__Trace`.
 * - `Browser mode emits folderUri only and degrades to defaults`: without a
 *   Tauri invoke, `folderUri` is set and `workspace` undefined;
 *   `builtinExtensionsPath` falls back to `<appRoot>/extensions`, `homeDir`
 *   `/`, `logsPath` `/tmp/.fiddee/logs`, `extensionsPath`
 *   `/tmp/.fiddee/extensions`; a non-ok `/product.json` keeps `FIDDEE`
 *   defaults.
 * - `_VSCODE_FILE_ROOT strips its origin for appRoot`: an `https://` root
 *   becomes its pathname.
 * - `Smoke-test driver is opt-in only`: no `enable-smoke-test-driver` key by
 *   default; a truthy host `userEnv.Smoke` or `userEnv.VSCODE_SMOKE_TEST_DRIVER`
 *   (case-insensitive key), a truthy `?Smoke=` query, or truthy
 *   `localStorage.Smoke` emits top-level `"enable-smoke-test-driver": true`; a
 *   falsy value leaves the key absent.
 * - `Windows host Path replaces the fallback PATH`: a host-reported `Path`
 *   collapses the default `PATH` entry (one `Path` key, never both spellings),
 *   and the degraded Windows fallback `PATH` includes the Windows PowerShell
 *   directory so `powershell` still resolves without a host environment.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `fetch`, `window` (`location`, `__TAURI__`) and `performance.now` so
 *   the 5 s invoke poll exits immediately; no Tauri host or Mountain process is
 *   exercised.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const RealPerformance = globalThis.performance;

const OriginalEnv = { ...process.env };

const RealFetch = globalThis.fetch;

beforeEach(() => {
	vi.resetModules();

	delete (globalThis as any)._VSCODE_FILE_ROOT;

	((): void => {
		let Calls = 0;

		Object.defineProperty(globalThis, "performance", {
			configurable: true,

			value: {
				now: () => {
					Calls += 1;

					return Calls === 1 ? 0 : 10_000;
				},
			},

			writable: true,
		});
	})();
});

afterEach(() => {
	globalThis.fetch = RealFetch;

	Object.defineProperty(globalThis, "performance", {
		configurable: true,

		value: RealPerformance,

		writable: true,
	});

	delete (globalThis as any)._VSCODE_FILE_ROOT;

	process.env = { ...OriginalEnv };

	vi.restoreAllMocks();
});

async function Load(): Promise<
	typeof import("../Source/Function/Install/Function/ResolveConfiguration.js").default
> {
	return (
		await import("../Source/Function/Install/Function/ResolveConfiguration.js")
	).default;
}

describe("Wind ResolveConfiguration", () => {
	it("Tauri mode adopts product.json, Mountain paths and the ?folder workspace", async () => {
		globalThis.fetch = vi.fn(async () => ({
			json: async () => ({
				applicationName: "fiddee",

				commit: "abc123",

				dataFolderName: ".fiddee",

				nameLong: "Fiddee",

				nameShort: "Fiddee",

				serverApplicationName: "fiddee-server",

				urlProtocol: "fiddee",

				version: "1.118.0",
			}),

			ok: true,
			status: 200,
		})) as unknown as typeof fetch;

		const Invoke = vi.fn(async () => ({
			builtinExtensionsPath: "/ext",

			devLog: "ipc",

			homeDir: "/home",

			logsPath: "/logs",

			tmpDir: "/tmp",

			userDataDir: "/ud",
		}));

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },

			location: {
				href: "http://localhost/?folder=%2Fwork%2Fproj",

				search: "?folder=%2Fwork%2Fproj",
			},
		};

		const Config: any = await (await Load())();

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: expect.stringMatching(/^nativeHost:/),

			params: [],
		});

		expect(Config.appRoot).toBe("/Static/Application/");

		expect(Config.builtinExtensionsPath).toBe("/ext");

		expect(Config.homeDir).toBe("/home");

		expect(Config.logsPath).toBe("/logs");

		expect(Config.tmpDir).toBe("/tmp");

		expect(Config.userDataDir).toBe("/ud");

		expect(Config.extensionsPath).toBe("/ud/extensions");

		expect(Config.profiles.all[0].extensionsResource).toEqual({
			path: "/ud/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.extensionsResource).toEqual({
			path: "/ud/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.product.nameShort).toBe("Fiddee");

		expect(Config.product.commit).toBe("abc123");

		expect(Config.workspace).toBeDefined();

		expect(Config.workspace.uri).toMatchObject({
			path: "/work/proj",

			scheme: "file",
		});

		expect(Config.folderUri).toBeUndefined();

		expect(Config["enable-smoke-test-driver"]).toBeUndefined();

		expect((globalThis as any).window.__Trace).toBe("ipc");
	});

	it("Browser mode emits folderUri only and degrades to defaults", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,

			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			location: {
				href: "http://localhost/?folder=%2Fwork%2Fproj",

				search: "?folder=%2Fwork%2Fproj",
			},
		};

		const Config: any = await (await Load())();

		expect(Config.folderUri).toMatchObject({
			path: "/work/proj",

			scheme: "file",
		});

		expect(Config.workspace).toBeUndefined();

		expect(Config.builtinExtensionsPath).toBe(
			"/Static/Application//extensions",
		);

		expect(Config.homeDir).toBe("/");

		expect(Config.logsPath).toBe("/tmp/.fiddee/logs");

		expect(Config.extensionsPath).toBe("/tmp/.fiddee/extensions");

		expect(Config.profiles.all[0].extensionsResource).toEqual({
			path: "/tmp.fiddee/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.extensionsResource).toEqual({
			path: "/tmp.fiddee/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.product.nameShort).toBe("FIDDEE");

		expect(Config.product.applicationName).toBe("fiddee");
	});

	it("_VSCODE_FILE_ROOT strips its origin for appRoot", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any)._VSCODE_FILE_ROOT = "https://example.test/custom/";

		(globalThis as any).window = {
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(Config.appRoot).toBe("/custom/");

		expect(Config.isInitialStartup).toBe(true);

		expect(Config.folderUri).toBeUndefined();
	});

	it("opts into the smoke-test driver from a truthy host environment", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const Invoke = vi.fn(async (Command: string) =>
			Command === "MountainGetWorkbenchConfiguration"
				? { userEnv: { Smoke: "1" } }
				: {},
		);

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(Config["enable-smoke-test-driver"]).toBe(true);
	});

	it("opts into the smoke-test driver from VSCODE_SMOKE_TEST_DRIVER and matches Windows key casing", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const Invoke = vi.fn(async (Command: string) =>
			Command === "MountainGetWorkbenchConfiguration"
				? { userEnv: { vscode_smoke_test_driver: "true" } }
				: {},
		);

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(Config["enable-smoke-test-driver"]).toBe(true);
	});

	it("opts into the smoke-test driver from the ?Smoke=1 query", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			location: { href: "http://localhost/?Smoke=1", search: "?Smoke=1" },
		};

		const Config: any = await (await Load())();

		expect(Config["enable-smoke-test-driver"]).toBe(true);
	});

	it("opts into the smoke-test driver from localStorage.Smoke", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			localStorage: {
				getItem: (Key: string) => (Key === "Smoke" ? "true" : null),
			},
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(Config["enable-smoke-test-driver"]).toBe(true);
	});

	it("keeps the smoke-test driver off for a falsy Smoke environment value", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const Invoke = vi.fn(async (Command: string) =>
			Command === "MountainGetWorkbenchConfiguration"
				? { userEnv: { Smoke: "0", VSCODE_SMOKE_TEST_DRIVER: "off" } }
				: {},
		);

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(Config["enable-smoke-test-driver"]).toBeUndefined();
	});

	it("Tauri mode emits a multi-root workspace identifier from the ?workspace file URI", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const WorkspaceURI = "file:///D:/work/smoketest.code-workspace";

		const Search = `?workspace=${encodeURIComponent(WorkspaceURI)}`;

		const Invoke = vi.fn(async () => ({
			homeDir: "/home",
			logsPath: "/logs",
			tmpDir: "/tmp",
			userDataDir: "/ud",
		}));

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
			location: { href: `http://localhost/${Search}`, search: Search },
		};

		const Config: any = await (await Load())();

		expect(Config.workspace).toBeDefined();

		expect(Config.workspace.uri).toBeUndefined();

		expect(Config.workspace.configPath).toEqual({
			authority: "",
			path: "/D:/work/smoketest.code-workspace",
			scheme: "file",
		});

		expect(typeof Config.workspace.id).toBe("string");

		expect(Config.workspace.id.length).toBeGreaterThan(0);

		expect(Config.folderUri).toBeUndefined();

		expect(Config.isInitialStartup).toBe(false);
	});

	it("Tauri mode prefers a ?workspace file over a ?folder and accepts a native workspace path", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const Search =
			"?folder=%2Fwork%2Fother&workspace=" +
			encodeURIComponent("D:\\work\\smoketest.code-workspace");

		const Invoke = vi.fn(async () => ({
			homeDir: "/home",
			logsPath: "/logs",
			tmpDir: "/tmp",
			userDataDir: "/ud",
		}));

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
			location: { href: `http://localhost/${Search}`, search: Search },
		};

		const Config: any = await (await Load())();

		expect(Config.workspace.configPath).toEqual({
			authority: "",
			path: "/D:/work/smoketest.code-workspace",
			scheme: "file",
		});

		expect(Config.workspace.uri).toBeUndefined();

		expect(Config.isInitialStartup).toBe(false);
	});

	it("host Path replaces the fallback PATH on Windows without leaving both keys", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const HostPath =
			"C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0;C:\\Windows\\System32;C:\\Windows";

		const Invoke = vi.fn(async (Command: string) =>
			Command === "MountainGetWorkbenchConfiguration"
				? {
						platform: "win32",
						userEnv: {
							Path: HostPath,
							USERPROFILE: "C:\\Users\\tester",
						},
					}
				: {},
		);

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(Config.userEnv.Path).toBe(HostPath);

		expect(Config.userEnv.PATH).toBeUndefined();

		expect(Config.userEnv.USERPROFILE).toBe("C:\\Users\\tester");

		expect(
			Object.keys(Config.userEnv).filter(
				(Key) => Key.toLowerCase() === "path",
			),
		).toEqual(["Path"]);
	});

	it("Windows fallback PATH includes WindowsPowerShell when the host reports no environment", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const Invoke = vi.fn(async (Command: string) =>
			Command === "MountainGetWorkbenchConfiguration"
				? { platform: "win32" }
				: {},
		);

		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(String(Config.userEnv.PATH)).toContain(
			"C:\\Windows\\System32\\WindowsPowerShell\\v1.0",
		);

		expect(Config.userEnv.Path).toBeUndefined();
	});
});
