/**
 * @module Function/Install/Function/ResolveConfiguration
 * @description
 * Asynchronously resolves the VSCode sandbox configuration.
 * Provides default configuration values for the Tauri webview environment.
 *
 * @see {@link Function/Install/Function/Install} Main installation function
 * @category Function
 */

import type { ISandboxConfiguration } from "./CreateProcess.js";

import Channel from "../../../IPC/Channel.js";

const DevLog = (Tag: string, ..._Args: unknown[]): void => {
	try {
		performance.mark(`land:config:${Tag}`);
	} catch {}
};

/**
 * Atom I5: fetch the resolved /product.json generated at build time by
 * `Maintain Codegen Product` from .env.Land's Product* vars.
 * Single source of truth - no hardcoded identity or version strings here.
 * Network failures fall through to minimal defaults so the workbench still
 * boots in degraded mode (with a visible version mismatch warning).
 */
type LandProduct = {
	nameShort: string;

	nameLong: string;

	applicationName: string;

	dataFolderName: string;

	version: string;

	commit: string;

	quality?: string;

	urlProtocol: string;

	serverApplicationName: string;

	embedderIdentifier?: string;
};

const LoadProductJSON = async (): Promise<LandProduct> => {
	const Base: LandProduct = {
		nameShort: "FIDDEE",

		nameLong: "FIDDEE",

		applicationName: "fiddee",

		dataFolderName: ".fiddee",

		version: "1.118.0",

		commit: "dev",

		urlProtocol: "fiddee",

		serverApplicationName: "fiddee-server",
	};

	try {
		const Response = await fetch("/product.json");

		if (Response.ok) {
			const Body = (await Response.json()) as Partial<LandProduct>;

			// exactOptionalPropertyTypes: only include optional keys if
			// the incoming value is a non-empty string. Undefined
			// assignments fail strict type-check.
			const Result: LandProduct = {
				nameShort: Body.nameShort ?? Base.nameShort,

				nameLong: Body.nameLong ?? Base.nameLong,

				applicationName: Body.applicationName ?? Base.applicationName,

				dataFolderName: Body.dataFolderName ?? Base.dataFolderName,

				version: Body.version ?? Base.version,

				commit: Body.commit ?? Base.commit,

				urlProtocol: Body.urlProtocol ?? Base.urlProtocol,

				serverApplicationName:
					Body.serverApplicationName ?? Base.serverApplicationName,
			};

			if (typeof Body.quality === "string") Result.quality = Body.quality;

			if (typeof Body.embedderIdentifier === "string")
				Result.embedderIdentifier = Body.embedderIdentifier;

			return Result;
		}

		DevLog("config", "product.json fetch non-ok:", Response.status);
	} catch (Error) {
		DevLog("config", "product.json fetch threw:", Error);
	}

	return Base;
};

/**
 * Resolves the VSCode sandbox configuration.
 * Returns ISandboxConfiguration (for browser workbench) but includes
 * additional fields that DesktopMain (INativeWindowConfiguration) reads.
 * The extra fields are silently ignored by the browser workbench.
 */
export async function ResolveConfiguration(): Promise<ISandboxConfiguration> {
	// Atom I5: resolve product identity from /product.json so every
	// consumer of this function gets the build-time-generated values.
	const Product = await LoadProductJSON();

	const FileRoot =
		typeof (globalThis as Record<string, unknown>)["_VSCODE_FILE_ROOT"] ===
		"string"
			? ((globalThis as Record<string, unknown>)[
					"_VSCODE_FILE_ROOT"
				] as string)
			: "/Static/Application/";

	// Strip origin from FileRoot for appRoot (workbench.js prepends vscode-file://)
	const AppRoot = FileRoot.replace(/^https?:\/\/[^/]+/, "");

	// Fetch real Tauri paths from Mountain. The Tauri runtime injects
	// `__TAURI_INTERNALS__` / `__TAURI__` via a content-script that races
	// with ES-module evaluation - under certain webview / page-load
	// orderings (and with the patched fork used by Mountain) the globals
	// can be undefined when this script first runs. Retry briefly with a
	// short polling budget so a single race doesn't permanently collapse
	// the workbench into degraded mode.
	let Paths = {
		userDataDir: "",

		logsPath: "",

		homeDir: "/",

		tmpDir: "/tmp",

		builtinExtensionsPath: "",
	};

	const ResolveInvoke = (): unknown =>
		(window as any).__TAURI_INTERNALS__?.invoke ??
		(window as any).__TAURI__?.core?.invoke ??
		(window as any).__TAURI__?.invoke;

	let Invoke: unknown = ResolveInvoke();

	if (typeof Invoke !== "function") {
		const Deadline = performance.now() + 5000;

		while (typeof Invoke !== "function" && performance.now() < Deadline) {
			await new Promise<void>((Resolve) => setTimeout(Resolve, 25));

			Invoke = ResolveInvoke();
		}

		if (typeof Invoke !== "function") {
			DevLog(
				"config",

				"Tauri IPC bridge never appeared - falling back to defaults. Workbench will boot but every native action (Open Folder, terminal, dialogs) will be a no-op.",
			);
		}
	}

	// True when running inside a Tauri webview (Mountain desktop shell).
	// DesktopMain reads `workspace` (ISingleFolderWorkspaceIdentifier).
	// The browser workbench reads `folderUri`.
	// Setting both causes the workbench to register the same git repository
	// twice via two independent workspace resolution paths, which makes the
	// Git extension call registerSCMProvider twice and produces duplicate
	// SCM group rows in the Source Control view.
	const IsTauri = typeof ResolveInvoke() === "function";

	try {
		if (typeof Invoke === "function") {
			Paths = await (
				Invoke as (
					cmd: string,

					args: Record<string, unknown>,
				) => Promise<typeof Paths>
			)("MountainIPCInvoke", {
				method: Channel.NativeHostGetEnvironmentPaths,
				params: [],
			});
		}
	} catch (Error) {
		DevLog("config", "MountainIPCInvoke failed:", Error);
	}

	DevLog("config", "paths:", JSON.stringify(Paths));

	// Pass Trace from Mountain environment to browser.
	if ((Paths as any).devLog) {
		(window as any).__Trace = (Paths as any).devLog;
	}

	// Read ?folder= from URL (set by pickFolderAndOpen navigation
	// + Mountain's `BuildInitialURL` which sources from
	// `~/.fiddee/workspaces/RecentlyOpened.json`'s top entry).
	const FolderParamRaw = new URLSearchParams(window.location.search).get(
		"folder",
	);

	// Defensive normalisation. RecentlyOpened.json stores workspace
	// URIs with a trailing slash (`file:///.../Mountain/`); after
	// `BuildInitialURL` strips the `file://` prefix and percent-
	// encodes the path, the URL-decoded `?folder=` value still ends
	// in `/`. Constructing `URI{scheme:"file", path: ".../Mountain/"}`
	// produces `URI.fsPath === ".../Mountain/"` (with trailing slash)
	// which makes `IUriIdentityService.extUri.relativePath(workspaceFolder,
	// fileUri)` and `ILabelService.getUriLabel(uri, { relative: true })`
	// fail to compute relative paths on macOS APFS - the breadcrumb
	// then renders the absolute `/Volumes/<vol>/...` path instead of
	// the workspace-relative `Source > Foo > Bar` form. Strip a single
	// trailing slash so the workspace folder URI matches the file URIs
	// the workbench produces (which never carry a trailing slash on
	// the parent directory part).
	const FolderParam = FolderParamRaw
		? FolderParamRaw.replace(/\/+$/, "") || "/"
		: null;

	const FolderURI = FolderParam
		? { scheme: "file", path: FolderParam, authority: "" }
		: undefined;

	// ISingleFolderWorkspaceIdentifier for the Electron (desktop) workbench.
	// The browser workbench reads `folderUri` but DesktopMain reads `workspace`.
	// reviveIdentifier() in desktop.main.ts calls URI.revive() on workspace.uri.
	const Workspace =
		FolderURI && FolderParam
			? {
					id: Array.from(FolderParam)
						.reduce(
							(Hash, Character) =>
								((Hash << 5) - Hash + Character.charCodeAt(0)) |
								0,

							0,
						)
						.toString(16)
						.replace("-", ""),

					uri: FolderURI,
				}
			: undefined;

	DevLog("config", "url:", window.location.href);

	DevLog("config", "folderUri:", JSON.stringify(FolderURI));

	DevLog("config", "workspace:", JSON.stringify(Workspace));

	DevLog("config", "isTauri:", String(IsTauri));

	// Mountain returns logsPath as a session-timestamped directory
	// (e.g., .../logs/20260410T105248) with window1/ already created.
	// Use it directly - no additional timestamp nesting needed.
	const LogsLocation = Paths.logsPath || undefined;

	return {
		windowId: 1,

		appRoot: AppRoot,

		userEnv: {
			PATH: "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",

			HOME: Paths.homeDir || "/",

			VSCODE_DEV: "true",

			USER: Paths.homeDir?.split("/").pop() || "user",
		},

		product: {
			// Atom I5: every field below is sourced from /product.json
			// (generated from .env.Land at build time). See LoadProductJSON.
			nameShort: Product.nameShort,

			nameLong: Product.nameLong,

			applicationName: Product.applicationName,

			version: Product.version,

			commit: Product.commit,

			date: new Date().toISOString(),

			urlProtocol: Product.urlProtocol,

			dataFolderName: Product.dataFolderName,

			serverApplicationName: Product.serverApplicationName,

			extensionProperties: {},

			defaultChatAgent: {
				extensionId: "vscode",

				chatExtensionId: "vscode",

				chatExtensionOutputId: "vscode",

				documentationUrl: "https://code.visualstudio.com/docs",

				skusDocumentationUrl: "https://code.visualstudio.com/docs",

				publicCodeMatchesUrl: "https://code.visualstudio.com/docs",

				manageSettingsUrl: "https://code.visualstudio.com/docs",

				managePlanUrl: "https://code.visualstudio.com/docs",

				manageOverageUrl: "https://code.visualstudio.com/docs",

				upgradePlanUrl: "https://code.visualstudio.com/docs",

				signUpUrl: "https://code.visualstudio.com/docs",

				termsStatementUrl: "https://code.visualstudio.com/terms",

				privacyStatementUrl: "https://privacy.microsoft.com",

				provider: {
					default: { id: "default", name: "Default" },

					enterprise: { id: "enterprise", name: "Enterprise" },

					google: { id: "google", name: "Google" },

					apple: { id: "apple", name: "Apple" },
				},

				providerUriSetting: "ai.provider.uri",

				providerScopes: [["read"], ["write"]],

				entitlementUrl: "https://code.visualstudio.com/docs",

				entitlementSignupLimitedUrl:
					"https://code.visualstudio.com/docs",

				tokenEntitlementUrl: "https://code.visualstudio.com/docs",

				mcpRegistryDataUrl: "https://code.visualstudio.com/docs",

				chatQuotaExceededContext: "",

				completionsQuotaExceededContext: "",

				walkthroughCommand: "",

				completionsMenuCommand: "",

				completionsRefreshTokenCommand: "",

				chatRefreshTokenCommand: "",

				generateCommitMessageCommand: "",

				resolveMergeConflictsCommand: "",

				completionsAdvancedSetting: "",

				completionsEnablementSetting: "",

				nextEditSuggestionsSetting: "",
			},
		},

		zoomLevel: 0,

		nls: { messages: [], language: "en" },

		// Desktop-specific fields (INativeWindowConfiguration)
		// These are read by DesktopMain.initServices() and must exist
		// to prevent crashes on property access.
		logLevel: undefined,

		loggers: [],

		profiles: {
			home: { scheme: "vscode-userdata", path: "/User" },

			all: [
				{
					id: "__default__profile__",

					name: "Default",

					isDefault: true,

					location: {
						scheme: "vscode-userdata",

						path: "/User/profiles/__default__profile__",
					},

					globalStorageHome: {
						scheme: "vscode-userdata",

						path: "/User/globalStorage",
					},

					settingsResource: {
						scheme: "vscode-userdata",

						path: "/User/settings.json",
					},

					keybindingsResource: {
						scheme: "vscode-userdata",

						path: "/User/keybindings.json",
					},

					tasksResource: {
						scheme: "vscode-userdata",

						path: "/User/tasks.json",
					},

					snippetsHome: {
						scheme: "vscode-userdata",

						path: "/User/snippets",
					},

					promptsHome: {
						scheme: "vscode-userdata",

						path: "/User/prompts",
					},

					extensionsResource: {
						scheme: "vscode-userdata",

						path: "/User/extensions.json",
					},

					mcpResource: {
						scheme: "vscode-userdata",

						path: "/User/mcp.json",
					},

					languageModelsResource: {
						scheme: "vscode-userdata",

						path: "/User/chatLanguageModels.json",
					},

					agentPluginsHome: {
						scheme: "vscode-userdata",

						path: "/User/agent-plugins",
					},

					cacheHome: {
						scheme: "vscode-userdata",

						path: "/User/caches",
					},
				},
			],

			profile: {
				id: "__default__profile__",

				name: "Default",

				isDefault: true,

				location: {
					scheme: "vscode-userdata",

					path: "/User/profiles/__default__profile__",
				},

				globalStorageHome: {
					scheme: "vscode-userdata",

					path: "/User/globalStorage",
				},

				settingsResource: {
					scheme: "vscode-userdata",

					path: "/User/settings.json",
				},

				keybindingsResource: {
					scheme: "vscode-userdata",

					path: "/User/keybindings.json",
				},

				tasksResource: {
					scheme: "vscode-userdata",

					path: "/User/tasks.json",
				},

				snippetsHome: {
					scheme: "vscode-userdata",

					path: "/User/snippets",
				},

				promptsHome: {
					scheme: "vscode-userdata",

					path: "/User/prompts",
				},

				extensionsResource: {
					scheme: "vscode-userdata",

					path: "/User/extensions.json",
				},

				mcpResource: {
					scheme: "vscode-userdata",

					path: "/User/mcp.json",
				},

				languageModelsResource: {
					scheme: "vscode-userdata",

					path: "/User/chatLanguageModels.json",
				},

				agentPluginsHome: {
					scheme: "vscode-userdata",

					path: "/User/agent-plugins",
				},

				cacheHome: {
					scheme: "vscode-userdata",

					path: "/User/caches",
				},
			},
		},

		os: { release: "24.0.0" },

		// Real paths from Mountain (Tauri PathResolver).
		// VS Code's AbstractNativeEnvironmentService wraps these with URI.file()
		// and `path.join(userDataDir, "User")`. If any of these is undefined,
		// `path.posix.join(undefined, "User")` throws
		// "The path argument must be of type string. Received type undefined"
		// during workbench `open()`. Always emit a string fallback even when
		// the Mountain IPC fails so the workbench still boots in degraded mode
		// instead of hard-crashing in initServices.
		homeDir: Paths.homeDir || "/",

		tmpDir: Paths.tmpDir || "/tmp",

		userDataDir: Paths.userDataDir || "/tmp/.fiddee",

		logsPath: LogsLocation || "/tmp/.fiddee/logs",

		// Extension paths - tells VS Code's NativeExtensionsScannerService where
		// to find built-in and user-installed extensions on disk. Mountain
		// resolves the built-in root from the scan-path configuration; the
		// page-origin layout is only a fallback when it did not answer.
		builtinExtensionsPath:
			Paths.builtinExtensionsPath || `${AppRoot}/extensions`,

		extensionsPath: `${Paths.userDataDir || "/tmp/.fiddee"}/extensions`,

		// Workspace resolution: folderUri and workspace must be mutually exclusive.
		// Both being set causes the workbench to open the same git repository
		// twice via two independent workspace paths, producing duplicate SCM
		// provider registrations and duplicate group rows in the Source Control view.
		//
		// In Tauri/Mountain (desktop): DesktopMain.reviveIdentifier() reads
		//   `workspace` (ISingleFolderWorkspaceIdentifier). Pass workspace only.
		// In browser (no Tauri): the browser workbench reads `folderUri`.
		//   Pass folderUri only.
		folderUri: IsTauri ? undefined : FolderURI,

		workspace: IsTauri ? Workspace : undefined,

		backupPath: undefined,

		fullscreen: false,

		policiesData: undefined,

		filesToOpenOrCreate: undefined,

		filesToDiff: undefined,

		filesToMerge: undefined,

		filesToWait: undefined,

		colorScheme: { dark: true, highContrast: false },

		autoDetectHighContrast: true,

		autoDetectColorScheme: false,

		isInitialStartup: !FolderParam,

		perfMarks: [],

		accessibilitySupport: false,
	} as unknown as ISandboxConfiguration & Record<string, unknown>;
}
