/**
 * # Wind/Source/Function/Install/Function/ResolveConfiguration.ts: builds the VSCode sandbox configuration for the Tauri webview environment.
 *
 * @module Function/Install/Function/ResolveConfiguration
 *
 * @see {@link Function/Install/Function/Install} Main installation function
 * @category Function
 *
 * ## Contract
 *
 * - `ResolveConfiguration() -> Promise<ISandboxConfiguration>` fetches `/product.json` via `LoadProductJSON`, reads `_VSCODE_FILE_ROOT` (default `"/Static/Application/"`), strips its origin for `appRoot`, and polls up to 5 s for a Tauri invoke function.
 * - When invoke is available, calls `MountainIPCInvoke` with `Channel.NativeHostGetEnvironmentPaths` and `params: []` for `builtinExtensionsPath`, `homeDir`, `logsPath`, `tmpDir` and `userDataDir`, each with a string fallback; it also queries `Channel.WindowGetZoom` for the initial `zoomLevel` (falling back to `0`).
 * - When invoke is available, calls the `MountainGetWorkbenchConfiguration` Tauri command and adopts the host process facts it reports: `platform`, `arch`, `execPath`, `VSCODE_CWD` (falling back to `appRoot`) as `cwd`, string entries of `versions`, and `userEnv` merged over the constructed defaults.
 * - When Mountain does not report `platform`/`arch` (command failed, timed out, or answered without them), derives them from the webview's `navigator.platform`/`navigator.userAgent` (`MacIntel` -> `darwin`, `Win32` -> `win32`, `Linux x86_64` -> `linux`) instead of leaving them absent; VS Code's `platform.js` reads `window.vscode.process.platform` and would otherwise treat a Mac build as non-macOS (Ctrl instead of Cmd shortcuts).
 * - Adopts the host `nls.language`/`nls.messages` reported by `MountainGetWorkbenchConfiguration` when present; otherwise resolves `nls.language` from `HostProcess.userEnv` (`VSCODE_NLS_CONFIG`/`VSLANG`/`LC_ALL`/`LANG`) or `navigator.language`, defaulting to `en`, using the same normalization as Mountain's `EnvironmentProvider::ResolveLanguage`.
 * - Resolves `product.urlProtocol` from the host `userEnv` `ProductURLProtocol` override when present, else `product.json`'s `urlProtocol`, validated as an RFC 3986 scheme with the generated `ProductURLProtocol` identity as the fallback.
 * - Reads `?folder=` and `?workspace=` from `window.location.search`, strips trailing slashes from folders (keeping `"/"`), normalises a Windows drive path to a `file:` URI path, and emits `workspace` in Tauri as either a single-folder `{id, uri}` or, when `?workspace=` names a `.code-workspace` file (a `file:` URI or native path), a multi-root `{id, configPath}`; a browser receives `folderUri` only, so the two never coexist.
 * - Opt-in workbench smoke-test driver: when the host `userEnv` carries a truthy `Smoke` or `VSCODE_SMOKE_TEST_DRIVER` (case-insensitive key match for Windows hosts), the build-time `import.meta.env.Smoke` define is truthy, the URL query carries a truthy `Smoke`, or `localStorage.Smoke` is `"1"`/`"true"`, the resolved configuration carries top-level `"enable-smoke-test-driver": true` for `NativeWorkbenchEnvironmentService`. When none is set the key is omitted, so default product behavior is unchanged.
 * - Opt-in `--disable-extensions` translation: when the host `userEnv` carries a truthy `DisableExtensions` (case-insensitive key match for Windows hosts), the resolved configuration carries top-level `"disable-extensions": true` for `NativeWorkbenchEnvironmentService`, which makes the workbench disable every non-builtin extension for this launch. When unset the key is omitted.
 * - Returns an object cast to `ISandboxConfiguration & Record<string, unknown>` including the extra fields read by `DesktopMain` (`workspace`, `product`, `profiles`, `userEnv`, etc.).
 *
 * ## Limits
 *
 * - Fetch or IPC failure falls back to defaults or empty paths so the workbench boots degraded rather than failing.
 * - Optional `product.json` fields (`quality`, `embedderIdentifier`) are included only when they are strings.
 * - Does not surface errors to the caller; diagnostics go through `DevLog` performance marks only.
 * - Degraded-mode path fallbacks (`/`, `/tmp`, `/tmp<GeneratedProductDataFolderName>`) stay POSIX-shaped and derive the dotfile leaf from the generated `ProductDataFolderName`: the host OS is known (host-reported `platform` or `DetectPlatform`) but `%TEMP%`/`%USERPROFILE%` are not observable from the webview, and Mountain's IPC supplies the native paths whenever it answers. `userEnv.PATH` is the one host-specific value and is selected per host OS (host-reported platform first, navigator-derived platform otherwise); when `MountainGetWorkbenchConfiguration` answers, its `userEnv` is merged over the constructed defaults case-insensitively on Windows so the host's full `Path` replaces the fallback `PATH` instead of coexisting with it as a second key. The Windows fallback `PATH` includes the Windows PowerShell directory so `powershell` still resolves in degraded (no-host) launches.
 */

import Channel from "../../../IPC/Channel.js";

import {
	ProductApplicationName,
	ProductCommit,
	ProductDataFolderName,
	ProductNameLong,
	ProductNameShort,
	ProductServerApplicationName,
	ProductURLProtocol,
	ProductVersion,
} from "../../Generated/ProductIdentity.js";

import { DetectArch, DetectPlatform } from "./Platform.js";

import MergeUserEnvironment from "./MergeUserEnvironment.js";

import type { ISandboxConfiguration } from "./CreateProcess.js";

declare const __DEV__: boolean | undefined;

/** POSIX-shaped degraded user-data root derived from the generated product identity. */
const FallbackUserDataDir = `/tmp${ProductDataFolderName}`;

/**
 * Converts a native path into the absolute URI path a `vscode-userdata`
 * resource uses (forward slashes, leading slash). Upstream
 * `node/userDataProfile.ts` builds the default profile's `extensionsResource`
 * from `URI.file(environmentService.extensionsPath)` joined with
 * `extensions.json`; `FileUserDataProvider` later maps the scheme back to the
 * native file, so the path must be the effective absolute directory.
 */
const ToResourcePath = (NativePath: string): string => {
	const Base = NativePath.replace(/\\/g, "/").replace(/\/+$/, "");

	return Base.startsWith("/") ? Base : `/${Base}`;
};

/** Records a `land:config:<Tag>` performance mark, ignoring failures; extra arguments are ignored. */
const DevLog = (Tag: string, ..._Args: unknown[]): void => {
	if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

	try {
		performance.mark(`land:config:${Tag}`);
	} catch {}
};

/** Normalizes a locale to the VS Code language-pack spelling; mirrors Mountain's `EnvironmentProvider::NormalizeLanguage`. */
const NormalizeLanguage = (Raw: string): string => {
	const Trimmed = Raw.trim();

	if (Trimmed.length === 0) return "en";

	const Normalized = ((Trimmed.split(".")[0] ?? "").split("@")[0] ?? "")
		.replace(/_/g, "-")
		.toLowerCase();

	if (Normalized.length === 0 || Normalized === "c" || Normalized === "posix")
		return "en";

	if (Normalized === "en" || Normalized.startsWith("en-")) return "en";

	if (Normalized === "zh" || Normalized.startsWith("zh-")) {
		return Normalized.includes("hant") || /-(tw|hk|mo)$/.test(Normalized)
			? "zh-tw"
			: "zh-cn";
	}

	if (Normalized === "pt-br") return "pt-br";

	return Normalized.split("-")[0] || "en";
};

/** Resolves the UI language from host `userEnv` or the browser locale. */
const ResolveLanguage = (Env?: Record<string, string>): string => {
	const NLS = Env?.["VSCODE_NLS_CONFIG"];

	if (NLS) {
		try {
			const Parsed = JSON.parse(NLS);

			for (const Key of ["resolvedLanguage", "userLocale", "locale"]) {
				const Value = Parsed?.[Key];

				if (typeof Value === "string" && Value.trim().length > 0) {
					return NormalizeLanguage(Value);
				}
			}
		} catch {}
	}

	for (const Key of ["VSLANG", "LC_ALL", "LANG"]) {
		const Value = Env?.[Key];

		if (typeof Value === "string" && Value.trim().length > 0) {
			return NormalizeLanguage(Value);
		}
	}

	if (typeof navigator !== "undefined" && navigator.language) {
		return NormalizeLanguage(navigator.language);
	}

	return "en";
};

/**
 * Shape of the build-time `/product.json` product identity, generated by `Maintain Codegen Product` from `.env.Land`'s Product* vars.
 */
type LandProduct = {
	[key: string]: unknown;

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

/** Resolves the product URI scheme from the host override or product.json. */
const ResolveURIScheme = (
	Env: Record<string, string> | undefined,

	Product: LandProduct,
): string => {
	const FromEnv = Env?.["ProductURLProtocol"];

	const Raw =
		typeof FromEnv === "string" && FromEnv.trim().length > 0
			? FromEnv
			: Product.urlProtocol;

	const Normalized = typeof Raw === "string" ? Raw.trim().toLowerCase() : "";

	return /^[a-z][a-z0-9+.-]*$/.test(Normalized)
		? Normalized
		: ProductURLProtocol;
};

/** True when an environment, define, query or storage value opts into the smoke-test driver. */
const IsEnabledFlag = (Value: unknown): boolean => {
	if (Value === true) return true;

	if (typeof Value !== "string") return false;

	const Normalized = Value.trim().toLowerCase();

	return (
		Normalized === "1" ||
		Normalized === "true" ||
		Normalized === "on" ||
		Normalized === "yes"
	);
};

/** Reads one environment entry by name, matching keys case-insensitively for Windows hosts. */
const ReadEnvironmentValue = (
	Environment: Record<string, string> | undefined,

	Name: string,
): string | undefined => {
	if (!Environment) return undefined;

	if (Object.prototype.hasOwnProperty.call(Environment, Name)) {
		return Environment[Name];
	}

	const LowerName = Name.toLowerCase();

	for (const [Key, Value] of Object.entries(Environment)) {
		if (Key.toLowerCase() === LowerName) return Value;
	}

	return undefined;
};

/**
 * True when the host environment, the build-time `Smoke` define, the URL query
 * or `localStorage` explicitly opts into the upstream workbench smoke-test driver.
 */
const ResolveSmokeTestDriver = (
	Environment: Record<string, string> | undefined,
): boolean => {
	if (
		IsEnabledFlag(ReadEnvironmentValue(Environment, "Smoke")) ||
		IsEnabledFlag(
			ReadEnvironmentValue(Environment, "VSCODE_SMOKE_TEST_DRIVER"),
		)
	) {
		return true;
	}

	if (
		typeof import.meta.env === "object" &&
		IsEnabledFlag((import.meta.env as { Smoke?: string }).Smoke)
	) {
		return true;
	}

	try {
		if (typeof window === "undefined") return false;

		const Query = new URLSearchParams(window.location.search).get("Smoke");

		if (IsEnabledFlag(Query)) return true;

		const Storage =
			typeof window !== "undefined" && "localStorage" in window
				? window.localStorage
				: undefined;

		const Stored = Storage ? Storage.getItem("Smoke") : null;

		return IsEnabledFlag(Stored);
	} catch {
		return false;
	}
};

/** Fetches `/product.json` and merges it over the generated ProductIdentity defaults; returns defaults on non-ok or thrown fetch. */
const LoadProductJSON = async (): Promise<LandProduct> => {
	const Base: LandProduct = {
		applicationName: ProductApplicationName,

		commit: ProductCommit,

		dataFolderName: ProductDataFolderName,

		nameLong: ProductNameLong,

		nameShort: ProductNameShort,

		serverApplicationName: ProductServerApplicationName,

		urlProtocol: ProductURLProtocol,

		version: ProductVersion,
	};

	try {
		const Response = await fetch("/product.json");

		if (Response.ok) {
			const Body = (await Response.json()) as Partial<LandProduct>;

			// Keep the whole product document: VS Code reads many upstream
			// product fields unguarded (`builtInExtensionsEnabledWithAutoUpdates`,
			// `extensionsGallery`, ...). Only the identity fields fall back to
			// Base when `/product.json` omits them.
			const Result: LandProduct = {
				...Body,

				applicationName: Body.applicationName ?? Base.applicationName,

				commit: Body.commit ?? Base.commit,

				dataFolderName: Body.dataFolderName ?? Base.dataFolderName,

				nameLong: Body.nameLong ?? Base.nameLong,

				nameShort: Body.nameShort ?? Base.nameShort,

				serverApplicationName:
					Body.serverApplicationName ?? Base.serverApplicationName,

				urlProtocol: Body.urlProtocol ?? Base.urlProtocol,

				version: Body.version ?? Base.version,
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
 * Resolves the VSCode sandbox configuration, including the extra fields `DesktopMain` reads that the browser workbench ignores.
 */
export default async (): Promise<ISandboxConfiguration> => {
	// Resolve product identity from /product.json so every consumer gets the build-time-generated values.
	const Product = await LoadProductJSON();

	// Strip origin from FileRoot for appRoot (workbench.js prepends vscode-file://)
	const AppRoot = (
		typeof (globalThis as Record<string, unknown>)["_VSCODE_FILE_ROOT"] ===
		"string"
			? ((globalThis as Record<string, unknown>)[
					"_VSCODE_FILE_ROOT"
				] as string)
			: "/Static/Application/"
	).replace(/^https?:\/\/[^/]+/, "");

	// Fetch real Tauri paths from Mountain. The Tauri runtime injects
	// `__TAURI_INTERNALS__` / `__TAURI__` via a content-script that races
	// with ES-module evaluation - under certain webview / page-load
	// orderings (and with the patched fork used by Mountain) the globals
	// can be undefined when this script first runs. Retry briefly with a
	// short polling budget so a single race doesn't permanently collapse
	// the workbench into degraded mode.
	let Paths = {
		builtinExtensionsPath: "",

		extensionsPath: "",

		homeDir: "/",

		logsPath: "",

		tmpDir: "/tmp",

		userDataDir: "",
	};

	const ResolveTauriInvoke = (): unknown =>
		(window as any).__TAURI_INTERNALS__?.invoke ??
		(window as any).__TAURI__?.core?.invoke ??
		(window as any).__TAURI__?.invoke;

	// Prefer the bridge-installed host seam: on a Tauri+VinegRPC route the
	// workbench boot config must travel over gRPC, not Tauri IPC.
	const ResolveInvoke = (): unknown => {
		const Host = (globalThis as any).__LAND_HOST__;

		if (
			Host &&
			Host.Kind !== "TauriBridge" &&
			typeof Host.Invoke === "function"
		) {
			// A Tauri webview on a browser route still waits for Tauri's globals
			// unless a browser host hook answers directly.
			if (
				Host.Kind === "BrowserBridge" &&
				typeof ResolveTauriInvoke() !== "function"
			) {
				const Browser = (globalThis as any).__LAND_BROWSER_HOST__;

				if (!Browser || typeof Browser.Invoke !== "function") {
					return undefined;
				}
			}

			return Host.Invoke;
		}

		return ResolveTauriInvoke();
	};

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
	const IsTauri = typeof ResolveTauriInvoke() === "function";

	try {
		if (typeof Invoke === "function") {
			const Returned = await (
				Invoke as (
					cmd: string,

					args: Record<string, unknown>,
				) => Promise<typeof Paths>
			)("MountainIPCInvoke", {
				method: Channel.NativeHostGetEnvironmentPaths,
				params: [],
			});

			// A Node-tier route can answer null for nativeHost methods. Keep
			// the defaults object instead of assigning null and crashing later
			// property reads (`Paths.homeDir` etc.) during preload.
			if (Returned && typeof Returned === "object") {
				Paths = { ...Paths, ...Returned };
			} else {
				DevLog(
					"config",

					"MountainIPCInvoke returned no environment paths; using defaults",
				);
			}
		}
	} catch (Error) {
		DevLog("config", "MountainIPCInvoke failed:", Error);
	}

	let InitialZoomLevel = 0;

	try {
		if (typeof Invoke === "function") {
			const Zoom = await (
				Invoke as (
					cmd: string,

					args: Record<string, unknown>,
				) => Promise<unknown>
			)("MountainIPCInvoke", {
				method: Channel.WindowGetZoom,

				params: [],
			});

			if (typeof Zoom === "number" && Number.isFinite(Zoom)) {
				InitialZoomLevel = Zoom;
			}
		}
	} catch (Error) {
		DevLog("config", "window:getZoom failed:", Error);
	}

	/** Host process facts reported by `MountainGetWorkbenchConfiguration`. */
	const HostProcess: {
		platform?: string;

		arch?: string;

		execPath?: string;

		cwd?: string;

		versions?: Record<string, string>;

		userEnv?: Record<string, string>;

		nls?: { language: string; messages: string[] };
	} = {};

	try {
		if (typeof Invoke === "function") {
			const Host = await (
				Invoke as (
					cmd: string,

					args: Record<string, unknown>,
				) => Promise<unknown>
			)("MountainGetWorkbenchConfiguration", {});

			if (Host !== null && typeof Host === "object") {
				const Raw = Host as Record<string, unknown>;

				if (typeof Raw["platform"] === "string" && Raw["platform"])
					HostProcess.platform = Raw["platform"];

				if (typeof Raw["arch"] === "string" && Raw["arch"])
					HostProcess.arch = Raw["arch"];

				if (typeof Raw["execPath"] === "string" && Raw["execPath"])
					HostProcess.execPath = Raw["execPath"];

				const HostCWD =
					typeof Raw["VSCODE_CWD"] === "string" && Raw["VSCODE_CWD"]
						? Raw["VSCODE_CWD"]
						: typeof Raw["appRoot"] === "string" && Raw["appRoot"]
							? Raw["appRoot"]
							: undefined;

				if (HostCWD) HostProcess.cwd = HostCWD;

				if (Raw["versions"] && typeof Raw["versions"] === "object") {
					const Versions: Record<string, string> = {};

					for (const [Key, Value] of Object.entries(
						Raw["versions"] as Record<string, unknown>,
					)) {
						if (typeof Value === "string") Versions[Key] = Value;
					}

					if (Object.keys(Versions).length > 0)
						HostProcess.versions = Versions;
				}

				if (Raw["userEnv"] && typeof Raw["userEnv"] === "object") {
					const UserEnv: Record<string, string> = {};

					for (const [Key, Value] of Object.entries(
						Raw["userEnv"] as Record<string, unknown>,
					)) {
						if (typeof Value === "string") UserEnv[Key] = Value;
					}

					if (Object.keys(UserEnv).length > 0)
						HostProcess.userEnv = UserEnv;
				}

				if (Raw["nls"] && typeof Raw["nls"] === "object") {
					const RawNLS = Raw["nls"] as Record<string, unknown>;

					if (
						typeof RawNLS["language"] === "string" &&
						RawNLS["language"].length > 0
					) {
						HostProcess.nls = {
							language: RawNLS["language"],

							messages: Array.isArray(RawNLS["messages"])
								? RawNLS["messages"].filter(
										(Each): Each is string =>
											typeof Each === "string",
									)
								: [],
						};
					}
				}
			}
		}
	} catch (Error) {
		DevLog("config", "MountainGetWorkbenchConfiguration failed:", Error);
	}

	// Mountain reports the real host OS/arch. When the command was unavailable
	// or answered without them, derive the facts the webview can observe so
	// `window.vscode.process.platform` is never left absent (VS Code's
	// `platform.js` then falls back to `"web"` / non-macOS and uses Ctrl
	// conventions on a Mac). A host-reported value always wins.
	if (HostProcess.platform === undefined) {
		HostProcess.platform = DetectPlatform();
	}

	if (HostProcess.arch === undefined) {
		HostProcess.arch = DetectArch();
	}

	if (typeof __DEV__ !== "undefined" && __DEV__) {
		DevLog("config", "paths:", JSON.stringify(Paths));
	}

	// Pass Trace from Mountain environment to browser.
	if ((Paths as any).devLog) {
		(window as any).__Trace = (Paths as any).devLog;
	}

	// Read ?folder= and ?workspace= from URL. Mountain publishes the boot
	// workspace as `?workspace=<file: URI>` for a `.code-workspace` file and
	// `?folder=<native path>` for single-folder launches; folder navigation
	// also writes `?folder=`.
	const SearchParams = new URLSearchParams(window.location.search);

	const FolderParamRaw = SearchParams.get("folder");

	const WorkspaceParamRaw = SearchParams.get("workspace");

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
		? FolderParamRaw.replace(/[\\/]+$/, "") || "/"
		: null;

	const WorkspaceParam = WorkspaceParamRaw ? WorkspaceParamRaw.trim() : null;

	// VS Code's URI path is not the native filesystem path: it must start with
	// `/` and use forward slashes. A Windows drive root therefore becomes
	// `/D:/`, not `D:\`. Passing the native path straight into URI.revive()
	// produces a relative path, which FileService rejects with
	// "Unable to resolve filesystem provider with relative file path".
	const ToFileURIPath = (NativePath: string): string => {
		let Path = NativePath.replace(/\\/g, "/");

		if (/^[A-Za-z]:$/.test(Path)) {
			Path += "/";
		}

		if (/^[A-Za-z]:\//.test(Path)) {
			Path = "/" + Path;
		}

		return Path;
	};

	const FolderURIPath = FolderParam ? ToFileURIPath(FolderParam) : undefined;

	const FolderURI = FolderURIPath
		? { authority: "", path: FolderURIPath, scheme: "file" }
		: undefined;

	// `?workspace=` carries the `.code-workspace` file either as a `file:` URI
	// (Mountain's window query) or as a native path. Normalise both to the
	// VS Code URI `{ authority, path, scheme }` shape; a Windows drive keeps
	// the leading `/` (`/D:/...`).
	let WorkspaceAuthority = "";

	let WorkspaceURIPath: string | undefined;

	if (WorkspaceParam) {
		if (/^file:\/\//i.test(WorkspaceParam)) {
			try {
				const Parsed = new URL(WorkspaceParam);

				WorkspaceAuthority = Parsed.host;

				WorkspaceURIPath =
					decodeURIComponent(Parsed.pathname).replace(
						/[\\/]+$/,

						"",
					) || "/";
			} catch {
				WorkspaceURIPath = ToFileURIPath(WorkspaceParam);
			}
		} else {
			WorkspaceURIPath = ToFileURIPath(
				WorkspaceParam.replace(/[\\/]+$/, ""),
			);
		}
	}

	const WorkspaceURI = WorkspaceURIPath
		? {
				authority: WorkspaceAuthority,

				path: WorkspaceURIPath,

				scheme: "file",
			}
		: undefined;

	const HashPath = (Path: string): string =>
		Array.from(Path)
			.reduce(
				(Hash, Character) =>
					((Hash << 5) - Hash + Character.charCodeAt(0)) | 0,

				0,
			)
			.toString(16)
			.replace("-", "");

	// ISingleFolderWorkspaceIdentifier for the Electron (desktop) workbench.
	// The browser workbench reads `folderUri` but DesktopMain reads `workspace`.
	// reviveIdentifier() in desktop.main.ts calls URI.revive() on workspace.uri.
	const FolderWorkspace =
		FolderURI && FolderURIPath
			? {
					id: HashPath(FolderURIPath),

					uri: FolderURI,
				}
			: undefined;

	// IWorkspaceIdentifier for a multi-root `.code-workspace`; reviveIdentifier()
	// reads `configPath` and WorkspaceService resolves the folders from that
	// file, deriving the `<stem> (Workspace)` title and storage identity.
	const MultiRootWorkspace =
		WorkspaceURI && WorkspaceURIPath
			? {
					configPath: WorkspaceURI,

					id: HashPath(WorkspaceURIPath),
				}
			: undefined;

	const Workspace = MultiRootWorkspace ?? FolderWorkspace;

	if (typeof __DEV__ !== "undefined" && __DEV__) {
		DevLog("config", "url:", window.location.href);

		DevLog("config", "folderUri:", JSON.stringify(FolderURI));

		DevLog("config", "workspaceURI:", JSON.stringify(WorkspaceURI));

		DevLog("config", "workspace:", JSON.stringify(Workspace));

		DevLog("config", "isTauri:", String(IsTauri));
	}

	// Mountain returns logsPath as a session-timestamped directory
	// (e.g., .../logs/20260410T105248) with window1/ already created.
	// Use it directly - no additional timestamp nesting needed.
	const LogsLocation = Paths.logsPath || undefined;

	// `homeDir` is a native path: `/home/<name>` on POSIX and
	// `C:\Users\<name>` on Windows. Split on both separators so the account
	// name is not the whole path on Windows; trailing separators are dropped
	// so a root (`/` or `C:\`) still yields the `"user"` fallback.
	const HomeName = Paths.homeDir
		?.replace(/[\\/]+$/, "")
		.split(/[\\/]/)
		.pop();

	// A drive root (`C:`) or POSIX root (`""`) has no account name.
	const UserName =
		HomeName && !/^[A-Za-z]:$/.test(HomeName) ? HomeName : "user";

	const SmokeTestDriver = ResolveSmokeTestDriver(HostProcess.userEnv);

	const DisableExtensions = IsEnabledFlag(
		ReadEnvironmentValue(HostProcess.userEnv, "DisableExtensions"),
	);

	const IsWindowsHost =
		(HostProcess.platform ?? DetectPlatform()) === "win32";

	// Fallback entries only: every host variable reported by Mountain overlays
	// these. `MergeUserEnvironment` compares names case-insensitively on
	// Windows, so the host's full `Path` replaces the fallback `PATH` and the
	// two never coexist as duplicate keys (which would make a spawned shell's
	// effective PATH depend on map iteration order downstream).
	const UserEnvironment = MergeUserEnvironment(
		{
			HOME: Paths.homeDir || "/",

			// Windows PATH entries are `;`-separated native directories; the
			// POSIX list is only valid on POSIX hosts. WindowsPowerShell is
			// listed explicitly because it is not part of the minimal fallback.
			PATH: IsWindowsHost
				? "C:\\Windows\\System32;C:\\Windows\\System32\\WindowsPowerShell\\v1.0;C:\\Windows;C:\\Windows\\System32\\Wbem"
				: "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",

			USER: UserName,

			VSCODE_DEV: "true",
		},

		HostProcess.userEnv,

		IsWindowsHost,
	);

	// Upstream `AbstractNativeEnvironmentService.extensionsPath` reads
	// `this.args['extensions-dir']`, not `options.extensionsPath`.
	// `NativeWorkbenchEnvironmentService` receives this object as its `args`,
	// so emit the effective root under both spellings.
	const EffectiveExtensionsPath =
		Paths.extensionsPath ||
		`${Paths.userDataDir || FallbackUserDataDir}/extensions`;

	// The default profile's `extensions.json` manifest lives in the effective
	// extensions root (the same directory Mountain scans: `--extensions-dir` >
	// `Lodge` > default). Upstream `node/userDataProfile.ts` derives
	// `extensionsResource` from `environmentService.extensionsPath`; the
	// renderer's `reviveProfile` forces the profiles-home scheme, so emit the
	// absolute root as a `vscode-userdata` resource instead of the old
	// `/User/extensions.json` placeholder. Without this the default profile
	// manifest and the raw-directory bootstrap scan point at
	// `<userDataDir>/User` while the extension host scans Lodge.
	const DefaultProfileExtensionsResource = {
		path: `${ToResourcePath(EffectiveExtensionsPath)}/extensions.json`,

		scheme: "vscode-userdata",
	};

	return {
		accessibilitySupport: false,

		appRoot: AppRoot,

		autoDetectColorScheme: false,

		autoDetectHighContrast: true,

		backupPath: undefined,

		// Extension paths - tells VS Code's NativeExtensionsScannerService where
		// to find built-in and user-installed extensions on disk. `extensionsPath`
		// is the effective user root Mountain scans (`--extensions-dir` > `Lodge`
		// > `<FiddeeRoot>/extensions`), so renderer extension contributions stay
		// aligned with the Cocoon extension host when a custom root is forwarded.
		// On the
		// embedded Tauri page the builtin extensions live in the served
		// frontend tree at `/Static/extensions` (`AppRoot` is
		// `/Static/Application/`, one level below `/Static`): Mountain's
		// filesystem `builtinExtensionsPath` points at an empty
		// `Contents/Resources/Static/Application/extensions` directory in the
		// embedded bundle, so the page-relative path is used there. Non-Tauri
		// hosts keep Mountain's resolved path, with the page layout as fallback.
		builtinExtensionsPath:
			Paths.builtinExtensionsPath ||
			(IsTauri && AppRoot
				? new URL(
						"../extensions",

						/^[a-z][a-z0-9+.-]*:\/\//i.test(AppRoot)
							? AppRoot
							: `http://local${AppRoot.startsWith("/") ? "" : "/"}${AppRoot}`,
					).pathname
				: `${AppRoot}/extensions`),

		colorScheme: { dark: true, highContrast: false },

		extensionsPath: EffectiveExtensionsPath,

		"extensions-dir": EffectiveExtensionsPath,

		// Opt-in upstream workbench smoke-test driver. The native desktop
		// workbench reads `args['enable-smoke-test-driver']` from this resolved
		// window configuration (`NativeWorkbenchEnvironmentService`), which is
		// what registers `window.driver`. Only present when explicitly requested,
		// so the default product configuration is unchanged.
		...(SmokeTestDriver ? { "enable-smoke-test-driver": true } : {}),

		// `--disable-extensions` (or the adapter's `DisableExtensions=1`
		// environment translation): the native workbench environment service
		// reads this window-configuration key as argv and disables every
		// non-builtin extension for this launch. Omitted unless requested.
		...(DisableExtensions ? { "disable-extensions": true } : {}),

		filesToDiff: undefined,

		filesToMerge: undefined,

		filesToOpenOrCreate: undefined,

		filesToWait: undefined,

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

		fullscreen: false,

		// Real paths from Mountain (Tauri PathResolver).
		// VS Code's AbstractNativeEnvironmentService wraps these with URI.file()
		// and `path.join(userDataDir, "User")`. If any of these is undefined,
		// `path.posix.join(undefined, "User")` throws
		// "The path argument must be of type string. Received type undefined"
		// during workbench `open()`. Always emit a string fallback even when
		// the Mountain IPC fails so the workbench still boots in degraded mode
		// instead of hard-crashing in initServices.
		homeDir: Paths.homeDir || "/",

		isInitialStartup: !FolderParam && !WorkspaceParam,

		// Desktop-specific fields (INativeWindowConfiguration)
		// These are read by DesktopMain.initServices() and must exist
		// to prevent crashes on property access.
		logLevel: undefined,

		loggers: [],

		logsPath: LogsLocation || `${FallbackUserDataDir}/logs`,

		nls: {
			language: NormalizeLanguage(
				HostProcess.nls?.language ??
					ResolveLanguage(HostProcess.userEnv),
			),

			messages: HostProcess.nls?.messages ?? [],
		},

		os: { release: "24.0.0" },

		perfMarks: [],

		policiesData: undefined,

		// Host process facts adopted from MountainGetWorkbenchConfiguration;
		// CreateProcess turns them into the sandbox `process` surface and
		// omits each field when Mountain did not answer.
		...(HostProcess.platform !== undefined
			? { platform: HostProcess.platform }
			: {}),
		...(HostProcess.arch !== undefined ? { arch: HostProcess.arch } : {}),
		...(HostProcess.execPath !== undefined
			? { execPath: HostProcess.execPath }
			: {}),
		...(HostProcess.cwd !== undefined ? { cwd: HostProcess.cwd } : {}),
		...(HostProcess.versions !== undefined
			? { versions: HostProcess.versions }
			: {}),

		product: {
			// The full `/product.json` document (see LoadProductJSON); the
			// explicit fields below are the identity/defaults the workbench
			// reads unguarded.
			...Product,

			applicationName: Product.applicationName,

			commit: Product.commit,

			dataFolderName: Product.dataFolderName,

			date: new Date().toISOString(),

			defaultChatAgent: {
				chatExtensionId: "vscode",

				chatExtensionOutputId: "vscode",

				chatQuotaExceededContext: "",

				chatRefreshTokenCommand: "",

				completionsAdvancedSetting: "",

				completionsEnablementSetting: "",

				completionsMenuCommand: "",

				completionsQuotaExceededContext: "",

				completionsRefreshTokenCommand: "",

				documentationUrl: "https://code.visualstudio.com/docs",

				entitlementSignupLimitedUrl:
					"https://code.visualstudio.com/docs",

				entitlementUrl: "https://code.visualstudio.com/docs",

				extensionId: "vscode",

				generateCommitMessageCommand: "",

				manageOverageUrl: "https://code.visualstudio.com/docs",

				managePlanUrl: "https://code.visualstudio.com/docs",

				manageSettingsUrl: "https://code.visualstudio.com/docs",

				mcpRegistryDataUrl: "https://code.visualstudio.com/docs",

				nextEditSuggestionsSetting: "",

				privacyStatementUrl: "https://privacy.microsoft.com",

				provider: {
					apple: { id: "apple", name: "Apple" },

					default: { id: "default", name: "Default" },

					enterprise: { id: "enterprise", name: "Enterprise" },

					google: { id: "google", name: "Google" },
				},

				providerScopes: [["read"], ["write"]],

				providerUriSetting: "ai.provider.uri",

				publicCodeMatchesUrl: "https://code.visualstudio.com/docs",

				resolveMergeConflictsCommand: "",

				signUpUrl: "https://code.visualstudio.com/docs",

				skusDocumentationUrl: "https://code.visualstudio.com/docs",

				termsStatementUrl: "https://code.visualstudio.com/terms",

				tokenEntitlementUrl: "https://code.visualstudio.com/docs",

				upgradePlanUrl: "https://code.visualstudio.com/docs",

				walkthroughCommand: "",
			},

			extensionProperties: {},

			nameLong: Product.nameLong,

			nameShort: Product.nameShort,

			serverApplicationName: Product.serverApplicationName,

			urlProtocol: ResolveURIScheme(HostProcess.userEnv, Product),

			version: Product.version,
		},

		profiles: {
			all: [
				{
					agentPluginsHome: {
						path: "/User/agent-plugins",

						scheme: "vscode-userdata",
					},

					cacheHome: {
						path: "/User/caches",

						scheme: "vscode-userdata",
					},

					extensionsResource: DefaultProfileExtensionsResource,

					globalStorageHome: {
						path: "/User/globalStorage",

						scheme: "vscode-userdata",
					},

					id: "__default__profile__",

					isDefault: true,

					keybindingsResource: {
						path: "/User/keybindings.json",

						scheme: "vscode-userdata",
					},

					languageModelsResource: {
						path: "/User/chatLanguageModels.json",

						scheme: "vscode-userdata",
					},

					location: {
						path: "/User/profiles/__default__profile__",

						scheme: "vscode-userdata",
					},

					mcpResource: {
						path: "/User/mcp.json",

						scheme: "vscode-userdata",
					},

					name: "Default",

					promptsHome: {
						path: "/User/prompts",

						scheme: "vscode-userdata",
					},

					settingsResource: {
						path: "/User/settings.json",

						scheme: "vscode-userdata",
					},

					snippetsHome: {
						path: "/User/snippets",

						scheme: "vscode-userdata",
					},

					tasksResource: {
						path: "/User/tasks.json",

						scheme: "vscode-userdata",
					},
				},
			],

			home: { path: "/User", scheme: "vscode-userdata" },

			profile: {
				agentPluginsHome: {
					path: "/User/agent-plugins",

					scheme: "vscode-userdata",
				},

				cacheHome: {
					path: "/User/caches",

					scheme: "vscode-userdata",
				},

				extensionsResource: DefaultProfileExtensionsResource,

				globalStorageHome: {
					path: "/User/globalStorage",

					scheme: "vscode-userdata",
				},

				id: "__default__profile__",

				isDefault: true,

				keybindingsResource: {
					path: "/User/keybindings.json",

					scheme: "vscode-userdata",
				},

				languageModelsResource: {
					path: "/User/chatLanguageModels.json",

					scheme: "vscode-userdata",
				},

				location: {
					path: "/User/profiles/__default__profile__",

					scheme: "vscode-userdata",
				},

				mcpResource: {
					path: "/User/mcp.json",

					scheme: "vscode-userdata",
				},

				name: "Default",

				promptsHome: {
					path: "/User/prompts",

					scheme: "vscode-userdata",
				},

				settingsResource: {
					path: "/User/settings.json",

					scheme: "vscode-userdata",
				},

				snippetsHome: {
					path: "/User/snippets",

					scheme: "vscode-userdata",
				},

				tasksResource: {
					path: "/User/tasks.json",

					scheme: "vscode-userdata",
				},
			},
		},

		tmpDir: Paths.tmpDir || "/tmp",

		userDataDir: Paths.userDataDir || FallbackUserDataDir,

		userEnv: UserEnvironment,

		windowId: 1,

		workspace: IsTauri ? Workspace : undefined,

		zoomLevel: InitialZoomLevel,
	} as unknown as ISandboxConfiguration & Record<string, unknown>;
};
