/**
 * # Wind/Test/ResolveConfiguration.test.ts: sandbox configuration resolution gate.
 *
 * @module Test/ResolveConfiguration
 *
 * ## Contract
 *
 * - `Tauri mode adopts product.json, Mountain paths and the ?folder workspace`:
 *   `MountainIPCInvoke` (`Channel.NativeHostGetEnvironmentPaths`, `params: []`)
 *   supplies the typed `LandEnvironmentDescriptor` fields
 *   (`builtinExtensionsPath`/`homeDir`/`logsPath`/`tmpDir`/`userDataDir`/
 *   `devLog`); `product.nameShort` comes from `/product.json`;
 *   `extensionsPath` falls back to `<userDataDir>/extensions` when the host
 *   omits it; every default-profile resource (`extensionsResource`,
 *   `settingsResource`, `location`, `mcpResource`, `cacheHome`, ...) and
 *   `profiles.home` is derived from the descriptor paths under
 *   `vscode-userdata` (never `/User/...` placeholders); `?folder=%2Fwork%2Fproj`
 *   yields a `workspace` (`uri: {scheme: "file", path: "/work/proj"}`) and no
 *   `folderUri`; `devLog` becomes `window.__Trace`.
 * - `Tauri mode adopts the host extensionsPath (Lodge) and typed profile paths`:
 *   a host descriptor carrying `extensionsPath` roots `extensionsPath`,
 *   `"extensions-dir"` and the default profile `extensionsResource` there,
 *   while `settingsResource`/`location`/`mcpResource`/`profiles.home` stay
 *   rooted at the descriptor `userDataDir`; `devLog: null` leaves
 *   `window.__Trace` unset; non-string/missing descriptor fields are ignored.
 * - `Browser mode emits folderUri only and degrades to defaults`: without a
 *   Tauri invoke, `folderUri` is set and `workspace` undefined;
 *   `builtinExtensionsPath` falls back to `<appRoot>/extensions`, `homeDir`
 *   `/`, `logsPath` `/tmp.fiddee/logs`, `extensionsPath`
 *   `/tmp.fiddee/extensions`; the degraded default profile resources derive
 *   from the degraded descriptor root; a non-ok `/product.json` keeps `FIDDEE`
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
 * - `Host accessibilitySupport is adopted for the stock workbench`: the
 *   boolean `accessibilitySupport` reported by `MountainGetWorkbenchConfiguration`
 *   (Mountain's OS screen-reader probe / `LAND_ACCESSIBILITY_SUPPORT` override)
 *   becomes the sandbox configuration `accessibilitySupport` the stock
 *   `AccessibilityService` reads through `window.accessibilitySupport`; an
 *   absent, `false` or non-boolean value reports `false`.
 * - `product.defaultChatAgent stays owned by product.json`: a product document
 *   without `defaultChatAgent` resolves with the structural placeholder whose
 *   `chatExtensionId`/`chatExtensionOutputId`/`extensionId` are empty (Wind
 *   never fabricates a 'vscode' agent or model; upstream `DefaultAccountService`
 *   still boots and its `!defaultChatAgent.chatExtensionId` guards treat no
 *   chat extension as configured), while a declared `defaultChatAgent` passes
 *   through unchanged.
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

		expect(Config.profiles.all[0].settingsResource).toEqual({
			path: "/ud/User/settings.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.location).toEqual({
			path: "/ud/User",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.mcpResource).toEqual({
			path: "/ud/User/mcp.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.cacheHome).toEqual({
			path: "/ud/User/profiles/.cache/__default__profile__",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.home).toEqual({
			path: "/ud/User/profiles",

			scheme: "vscode-userdata",
		});

		expect(JSON.stringify(Config.profiles)).not.toContain('"/User/');

		expect(Config.product.nameShort).toBe("Fiddee");

		expect(Config.product.commit).toBe("abc123");

		expect(Config.product.defaultChatAgent).toBeUndefined();

		expect(Config.workspace).toBeDefined();

		expect(Config.workspace.uri).toMatchObject({
			path: "/work/proj",

			scheme: "file",
		});

		expect(Config.folderUri).toBeUndefined();

		expect(Config["enable-smoke-test-driver"]).toBeUndefined();

		expect((globalThis as any).window.__Trace).toBe("ipc");
	});

	it("Tauri mode adopts the host extensionsPath (Lodge) and typed profile paths", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,

			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async (Command: string, Args?: any) => {
						if (Command === "MountainGetWorkbenchConfiguration")
							return {};

						if (
							Args?.["method"] ===
							"nativeHost:getEnvironmentPaths"
						)
							return {
								builtinExtensionsPath: "C:\\App\\extensions",

								devLog: null,

								extensionsPath: "D:\\Lodge\\extensions-dir",

								homeDir: "C:\\Users\\tester",

								logsPath: "C:\\data\\logs\\20261228T180000",

								schema: "Land.EnvironmentDescriptor/1",

								tmpDir: "C:\\Temp",

								userDataDir: "C:\\data",
							};

						if (Args?.["method"] === "window:getZoom") return 1;

						return undefined;
					}),
				},
			},
			location: { href: "http://localhost/", search: "" },
		};

		delete (globalThis as any).__Trace;

		const Config: any = await (await Load())();

		expect(Config.extensionsPath).toBe("D:\\Lodge\\extensions-dir");

		expect(Config["extensions-dir"]).toBe("D:\\Lodge\\extensions-dir");

		expect(Config.profiles.profile.extensionsResource).toEqual({
			path: "/D:/Lodge/extensions-dir/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.settingsResource).toEqual({
			path: "/C:/data/User/settings.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.location).toEqual({
			path: "/C:/data/User",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.mcpResource).toEqual({
			path: "/C:/data/User/mcp.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.home).toEqual({
			path: "/C:/data/User/profiles",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.all[0]).toEqual(Config.profiles.profile);

		expect(Config.logsPath).toBe("C:\\data\\logs\\20261228T180000");

		expect(Config.homeDir).toBe("C:\\Users\\tester");

		expect((globalThis as any).window.__Trace).toBeUndefined();
	});

	it("ignores non-string fields in a malformed environment descriptor payload", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,

			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async (Command: string, Args?: any) => {
						if (Command === "MountainGetWorkbenchConfiguration")
							return {};

						if (
							Args?.["method"] ===
							"nativeHost:getEnvironmentPaths"
						)
							return {
								builtinExtensionsPath: 7,

								devLog: { not: "a trace" },

								extensionsPath: ["/bad"],

								homeDir: "/home/tester",

								logsPath: null,

								tmpDir: "/tmp",

								userDataDir: "/ud",
							};

						if (Args?.["method"] === "window:getZoom") return 0;

						return undefined;
					}),
				},
			},
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(Config.userDataDir).toBe("/ud");

		expect(Config.homeDir).toBe("/home/tester");

		expect(Config.logsPath).toBe("/tmp.fiddee/logs");

		expect(Config.extensionsPath).toBe("/ud/extensions");

		expect(Config.profiles.profile.extensionsResource).toEqual({
			path: "/ud/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.settingsResource).toEqual({
			path: "/ud/User/settings.json",

			scheme: "vscode-userdata",
		});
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

		expect(Config.logsPath).toBe("/tmp.fiddee/logs");

		expect(Config.extensionsPath).toBe("/tmp.fiddee/extensions");

		expect(Config.profiles.all[0].extensionsResource).toEqual({
			path: "/tmp.fiddee/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.extensionsResource).toEqual({
			path: "/tmp.fiddee/extensions/extensions.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.settingsResource).toEqual({
			path: "/tmp.fiddee/User/settings.json",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.profile.location).toEqual({
			path: "/tmp.fiddee/User",

			scheme: "vscode-userdata",
		});

		expect(Config.profiles.home).toEqual({
			path: "/tmp.fiddee/User/profiles",

			scheme: "vscode-userdata",
		});

		expect(JSON.stringify(Config.profiles)).not.toContain('"/User/');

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

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async (Command: string) =>
						Command === "MountainGetWorkbenchConfiguration"
							? { userEnv: { Smoke: "1" } }
							: {},
					),
				},
			},
			location: { href: "http://localhost/", search: "" },
		};

		expect(
			((await (await Load())()) satisfies any)[
				"enable-smoke-test-driver"
			],
		).toBe(true);
	});

	it("opts into the smoke-test driver from VSCODE_SMOKE_TEST_DRIVER and matches Windows key casing", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async (Command: string) =>
						Command === "MountainGetWorkbenchConfiguration"
							? { userEnv: { vscode_smoke_test_driver: "true" } }
							: {},
					),
				},
			},
			location: { href: "http://localhost/", search: "" },
		};

		expect(
			((await (await Load())()) satisfies any)[
				"enable-smoke-test-driver"
			],
		).toBe(true);
	});

	it("opts into the smoke-test driver from the ?Smoke=1 query", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			location: { href: "http://localhost/?Smoke=1", search: "?Smoke=1" },
		};

		expect(
			((await (await Load())()) satisfies any)[
				"enable-smoke-test-driver"
			],
		).toBe(true);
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

		expect(
			((await (await Load())()) satisfies any)[
				"enable-smoke-test-driver"
			],
		).toBe(true);
	});

	it("keeps the smoke-test driver off for a falsy Smoke environment value", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async (Command: string) =>
						Command === "MountainGetWorkbenchConfiguration"
							? {
									userEnv: {
										Smoke: "0",
										VSCODE_SMOKE_TEST_DRIVER: "off",
									},
								}
							: {},
					),
				},
			},
			location: { href: "http://localhost/", search: "" },
		};

		expect(
			((await (await Load())()) satisfies any)[
				"enable-smoke-test-driver"
			],
		).toBeUndefined();
	});

	it("Tauri mode emits a multi-root workspace identifier from the ?workspace file URI", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,
			status: 404,
		})) as unknown as typeof fetch;

		const Search = `?workspace=${encodeURIComponent("file:///D:/work/smoketest.code-workspace")}`;

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async () => ({
						homeDir: "/home",
						logsPath: "/logs",
						tmpDir: "/tmp",
						userDataDir: "/ud",
					})),
				},
			},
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

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async () => ({
						homeDir: "/home",
						logsPath: "/logs",
						tmpDir: "/tmp",
						userDataDir: "/ud",
					})),
				},
			},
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

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async (Command: string) =>
						Command === "MountainGetWorkbenchConfiguration"
							? {
									platform: "win32",
									userEnv: {
										Path: HostPath,
										USERPROFILE: "C:\\Users\\tester",
									},
								}
							: {},
					),
				},
			},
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

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async (Command: string) =>
						Command === "MountainGetWorkbenchConfiguration"
							? { platform: "win32" }
							: {},
					),
				},
			},
			location: { href: "http://localhost/", search: "" },
		};

		const Config: any = await (await Load())();

		expect(String(Config.userEnv.PATH)).toContain(
			"C:\\Windows\\System32\\WindowsPowerShell\\v1.0",
		);

		expect(Config.userEnv.Path).toBeUndefined();
	});

	it("adopts the host accessibilitySupport signal for the stock workbench", async () => {
		globalThis.fetch = vi.fn(async () => ({
			ok: false,

			status: 404,
		})) as unknown as typeof fetch;

		const LoadWith = async (
			Host: Record<string, unknown>,
		): Promise<any> => {
			(globalThis as any).window = {
				__TAURI__: {
					core: {
						invoke: vi.fn(async (Command: string) =>
							Command === "MountainGetWorkbenchConfiguration"
								? Host
								: {},
						),
					},
				},
				location: { href: "http://localhost/", search: "" },
			};

			return (await Load())() satisfies any;
		};

		expect(
			(await LoadWith({ accessibilitySupport: true }))
				.accessibilitySupport,
		).toBe(true);

		expect(
			(await LoadWith({ accessibilitySupport: false }))
				.accessibilitySupport,
		).toBe(false);

		expect((await LoadWith({})).accessibilitySupport).toBe(false);

		expect(
			(await LoadWith({ accessibilitySupport: "yes" }))
				.accessibilitySupport,
		).toBe(false);
	});

	it("keeps product.defaultChatAgent owned by product.json", async () => {
		const LoadWithProduct = async (
			ProductDocument: Record<string, unknown>,
		): Promise<any> => {
			globalThis.fetch = vi.fn(async () => ({
				json: async () => ProductDocument,
				ok: true,
				status: 200,
			})) as unknown as typeof fetch;

			(globalThis as any).window = {
				__TAURI__: {
					core: { invoke: vi.fn(async () => ({})) },
				},
				location: { href: "http://localhost/", search: "" },
			};

			return (await Load())() satisfies any;
		};

		const Declared = {
			chatExtensionId: "example.chat",
			extensionId: "example.chat",
		};

		const Placeholder = (await LoadWithProduct({})).product
			.defaultChatAgent;

		expect(Placeholder.chatExtensionId).toBe("");

		expect(Placeholder.chatExtensionOutputId).toBe("");

		expect(Placeholder.extensionId).toBe("");

		expect(Placeholder.provider.default).toEqual({
			id: "default",
			name: "Default",
		});

		expect(Placeholder.providerScopes).toEqual([["read"], ["write"]]);

		expect(
			(await LoadWithProduct({ defaultChatAgent: Declared })).product
				.defaultChatAgent,
		).toEqual(Declared);
	});
});
