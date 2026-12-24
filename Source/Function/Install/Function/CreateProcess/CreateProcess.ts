/**
 * Creates the sandbox node process interface with browser-safe constants and `Configuration.userEnv` as `env`.
 */

import type ISandboxConfiguration from "./ISandboxConfiguration.js";
import type ISandboxNodeProcess from "./ISandboxNodeProcess.js";
import MemoryNumber from "./MemoryNumber.js";
import ResolveInvoke from "./ResolveInvoke.js";

export default (
	Configuration: ISandboxConfiguration,
): ISandboxNodeProcess => {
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
								Info["private"] ?? Info["privateBytes"],
							),

							residentSet: MemoryNumber(
								Info["residentSet"] ?? Info["workingSetSize"],
							),

							shared: MemoryNumber(
								Info["shared"] ?? Info["sharedBytes"],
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
};
