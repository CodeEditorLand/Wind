/**
 * # Wind/Source/Function/Install/Function/CreateProcess.ts: factory for the sandbox `process` interface exposed to the installed workbench.
 *
 * @module Function/Install/Function/CreateProcess
 *
 * @see {@link Function/Install/Function/Install} Main installation function
 * @category Function
 *
 * ## Contract
 *
 * - `CreateProcess(Configuration) -> ISandboxNodeProcess`: returns a renderer process whose `platform`, `arch`, `execPath`, `cwd()` and `versions` come from the host configuration (`platform`, `arch`, `execPath`, `VSCODE_CWD`/`cwd`, `versions`) when present, falling back to the browser-observable defaults `platform: "web"`, `arch: "web"`, `execPath: "/"`, `cwd()` returning `"/"`, versions `node: "20.0.0"`, `electron: "0.0.0"` and `chrome` parsed from `navigator.userAgent`'s `Chrome/<n>` token or `"0"`; `env` is `Configuration.userEnv ?? {}`.
 * - `getProcessMemoryInfo` calls Tauri's direct `process_get_memory_info` command when `__TAURI__.core.invoke`, `__TAURI__.invoke` or `__TAURI_INTERNALS__.invoke` is reachable, normalising `{ private, residentSet, shared }` (or the Electron `privateBytes`/`workingSetSize`/`sharedBytes` aliases) and resolving zeroed counters when the invoke is unavailable or fails.
 * - `shellEnv` resolves the configuration's `userEnv`; `on("uncaughtException" | "unhandledRejection", callback)` subscribes to the webview's `error` / `unhandledrejection` events and normalises the reason to an `Error`; other event names are ignored.
 *
 * ## Limits
 *
 * - `on` adds one webview listener per call and never removes it; `chrome` falls back to `"0"` when the user agent has no Chrome token.
 */

/** Configuration accepted by `CreateProcess`; `userEnv` seeds the sandbox environment. */
export interface ISandboxConfiguration {
	userEnv?: Record<string, string>;

	zoomLevel?: number;

	/** Host platform identifier reported by Mountain (`win32`, `darwin`, `linux`, ...). */
	platform?: string;

	/** Host CPU architecture reported by Mountain (`x64`, `arm64`, ...). */
	arch?: string;

	/** Host executable path reported by Mountain. */
	execPath?: string;

	/** Host working directory reported by Mountain. */
	cwd?: string;

	/** Host `VSCODE_CWD` reported by Mountain. */
	VSCODE_CWD?: string;

	/** Host version strings reported by Mountain (`node`, `chrome`, `electron`, ...). */
	versions?: Record<string, string>;

	[key: string]: unknown;
}

/** Minimal VSCode-compatible `process` surface backed by browser-safe values. */
export interface ISandboxNodeProcess {
	platform: string;

	arch: string;

	type: string;

	execPath: string;

	env: Record<string, string>;

	cwd: () => string;

	versions: { node: string; chrome: string; electron: string };

	on: (Type: string, Callback: (...Args: unknown[]) => void) => void;

	getProcessMemoryInfo: () => Promise<{
		private: number;

		residentSet: number;

		shared: number;
	}>;

	shellEnv: () => Promise<Record<string, string>>;
}

/** Resolve the host's Tauri invoke function, or `undefined` outside Tauri. */
const ResolveInvoke = ():
	| ((Command: string, Args?: Record<string, unknown>) => Promise<unknown>)
	| undefined => {
	if (typeof window === "undefined") return undefined;

	const Host = window as any;

	const Invoke =
		Host.__TAURI__?.core?.invoke ??
		Host.__TAURI__?.invoke ??
		Host.__TAURI_INTERNALS__?.invoke;

	return typeof Invoke === "function" ? Invoke : undefined;
};

/** Coerce a memory counter to a finite number, defaulting to zero. */
const MemoryNumber = (Value: unknown): number =>
	typeof Value === "number" && Number.isFinite(Value) ? Value : 0;

/**
 * Creates the sandbox node process interface with browser-safe constants and `Configuration.userEnv` as `env`.
 */
export function CreateProcess(
	Configuration: ISandboxConfiguration,
): ISandboxNodeProcess {
	const Env = Configuration.userEnv ?? {};

	const HostVersions =
		Configuration.versions && typeof Configuration.versions === "object"
			? Configuration.versions
			: {};

	/** Use a non-empty string from the host configuration, else the fallback. */
	const HostString = (Value: unknown, Fallback: string): string =>
		typeof Value === "string" && Value.length > 0 ? Value : Fallback;

	/** Use a non-empty host version string, else the fallback. */
	const HostVersion = (Name: string, Fallback: string): string =>
		HostString(HostVersions[Name], Fallback);

	const Platform = HostString(Configuration.platform, "web");

	const Arch = HostString(Configuration.arch, "web");

	const ExecPath = HostString(Configuration.execPath, "/");

	const Cwd = HostString(
		Configuration.VSCODE_CWD,

		HostString(Configuration.cwd, "/"),
	);

	/** Subscribe to the webview error events Electron's `process.on` mirrors. */
	const On = (Type: string, Callback: (...Args: unknown[]) => void): void => {
		try {
			if (
				typeof window === "undefined" ||
				typeof window.addEventListener !== "function"
			)
				return;

			if (Type === "uncaughtException") {
				window.addEventListener("error", (Event: ErrorEvent) => {
					const Error_ =
						Event.error instanceof Error
							? Event.error
							: new Error(Event.message || "Uncaught exception");

					Callback(Error_);
				});
			} else if (Type === "unhandledRejection") {
				window.addEventListener(
					"unhandledrejection",

					(Event: PromiseRejectionEvent) => {
						const Reason =
							Event.reason instanceof Error
								? Event.reason
								: new Error(String(Event.reason));

						Callback(Reason);
					},
				);
			}
		} catch {
			/* no webview event target - the subscription degrades to a no-op */
		}
	};

	return {
		arch: Arch,

		cwd: () => Cwd,

		env: Env,

		execPath: ExecPath,

		getProcessMemoryInfo: async () => {
			try {
				const Invoke = ResolveInvoke();

				if (Invoke !== undefined) {
					const Info = (await Invoke(
						"process_get_memory_info",

						{},
					)) as Record<string, unknown> | null | undefined;

					if (Info && typeof Info === "object") {
						return {
							private: MemoryNumber(
								Info.private ?? Info.privateBytes,
							),

							residentSet: MemoryNumber(
								Info.residentSet ?? Info.workingSetSize,
							),

							shared: MemoryNumber(
								Info.shared ?? Info.sharedBytes,
							),
						};
					}
				}
			} catch {
				// Fall through to the zeroed counters below.
			}

			return { private: 0, residentSet: 0, shared: 0 };
		},

		on: On,

		platform: Platform,

		shellEnv: async () => Env,

		type: "renderer",

		versions: {
			chrome: HostVersion(
				"chrome",

				navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || "0",
			),

			electron: HostVersion("electron", "0.0.0"),

			node: HostVersion("node", "20.0.0"),
		},
	};
}
