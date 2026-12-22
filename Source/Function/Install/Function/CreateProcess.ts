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
 * - `on` is a no-op; `getProcessMemoryInfo` resolves zeroed counters; `shellEnv` resolves `{}`.
 *
 * ## Limits
 *
 * - Does not register event listeners or report real memory; `chrome` falls back to `"0"` when the user agent has no Chrome token.
 */

/** Configuration accepted by `CreateProcess`; `userEnv` seeds the sandbox environment. */
export interface ISandboxConfiguration {

	userEnv?: Record<string, string>;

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

/**
 * Creates the sandbox node process interface with browser-safe constants and `Configuration.userEnv` as `env`.
 */
export function CreateProcess(
	Configuration: ISandboxConfiguration,
): ISandboxNodeProcess {

	return {
		arch: "web",

		cwd: () => "/",

		env: Configuration.userEnv ?? {},

		execPath: "/",

		getProcessMemoryInfo: async () => ({
			private: 0,
			residentSet: 0,
			shared: 0,
		}),

		on: (_Type: string, _Callback: Function): void => {},

		platform: "web",

		shellEnv: async () => ({}),

		type: "renderer",

		versions: {
			chrome: navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || "0",

			electron: "0.0.0",

			node: "20.0.0",
		},
	};
}
