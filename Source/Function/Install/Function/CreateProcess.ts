/**
 * @module Function/Install/Function/CreateProcess
 * @description
 * Factory function that creates a sandbox node process interface compatible with VSCode.
 * Provides platform-specific environment information and process details.
 *
 * @see {@link Function/Install/Function/Install} Main installation function
 * @category Function
 */

export interface ISandboxConfiguration {
	userEnv?: Record<string, string>;

	[key: string]: unknown;
}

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
 * Creates a sandbox node process interface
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
