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
 * - `CreateProcess(Configuration) -> ISandboxNodeProcess`: returns a fixed web process with `platform: "web"`, `arch: "web"`, `type: "renderer"`, `execPath: "/"`, `cwd()` returning `"/"`, `env` equal to `Configuration.userEnv ?? {}`, and versions `node: "20.0.0"`, `electron: "0.0.0"`, `chrome` parsed from `navigator.userAgent`'s `Chrome/<n>` token or `"0"`.
 * - `getProcessMemoryInfo` calls Tauri's direct `process_get_memory_info` command when `__TAURI__.core.invoke`, `__TAURI__.invoke` or `__TAURI_INTERNALS__.invoke` is reachable, normalising `{ private, residentSet, shared }` (or the Electron `privateBytes`/`workingSetSize`/`sharedBytes` aliases) and resolving zeroed counters when the invoke is unavailable or fails.
 * - `shellEnv` resolves the configuration's `userEnv`; `on` is a no-op.
 *
 * ## Limits
 *
 * - Does not register event listeners (`on` stays inert); `chrome` falls back to `"0"` when the user agent has no Chrome token.
 */

/** Configuration accepted by `CreateProcess`; `userEnv` seeds the sandbox environment. */
export interface ISandboxConfiguration {

	userEnv?: Record<string, string>;

	zoomLevel?: number;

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

	return {
		arch: "web",

		cwd: () => "/",

		env: Env,

		execPath: "/",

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

		on: (_Type: string, _Callback: Function): void => {},

		platform: "web",

		shellEnv: async () => Env,

		type: "renderer",

		versions: {
			chrome: navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || "0",

			electron: "0.0.0",

			node: "20.0.0",
		},
	};
}
