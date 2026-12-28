/**
 * Creates the sandbox node process interface with browser-safe constants and `Configuration.userEnv` as `env`.
 *
 * `env` and `shellEnv()` share one normalized copy of the host map in which
 * Windows case-variant names (for example a fallback `PATH` beside the host's
 * `Path`) are collapsed to a single entry, so terminals launched from this
 * process never inherit two conflicting values for the same variable.
 */

import type ISandboxConfiguration from "./ISandboxConfiguration.js";

import type ISandboxNodeProcess from "./ISandboxNodeProcess.js";

import MemoryNumber from "./MemoryNumber.js";

import { DetectArch, DetectPlatform } from "../Platform.js";

import ResolveInvoke from "./ResolveInvoke.js";

import MergeUserEnvironment from "../MergeUserEnvironment.js";

export default (Configuration: ISandboxConfiguration): ISandboxNodeProcess => {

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

	// Host-reported platform/arch always win. When Mountain did not answer,
	// fall back to what the webview can observe (`MacIntel` -> `darwin`,
	// `Win32` -> `win32`, `Linux x86_64` -> `linux`) rather than `"web"`,
	// which VS Code's `platform.js` treats as non-macOS/non-Windows.
	const Platform = HostString(Configuration.platform, DetectPlatform());

	// Collapse case-variant environment names on Windows (for example a
	// fallback `PATH` alongside the host's `Path`) before exposing the map as
	// `env` and as the shell environment terminals inherit. `shellEnv()` feeds
	// the terminal environment directly, so a duplicate here would reach the
	// PTY spawn as two case-variant entries.
	const Env = MergeUserEnvironment(
		{},

		Configuration.userEnv,

		Platform === "win32",
	);

	const Arch = HostString(Configuration.arch, DetectArch());

	const ExecPath = HostString(Configuration.execPath, "/");

	const CWD = HostString(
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
					Callback(
						Event.error instanceof Error
							? Event.error
							: new Error(Event.message || "Uncaught exception"),
					);
				});
			} else if (Type === "unhandledRejection") {
				window.addEventListener(
					"unhandledrejection",

					(Event: PromiseRejectionEvent) => {
						Callback(
							Event.reason instanceof Error
								? Event.reason
								: new Error(String(Event.reason)),
						);
					},
				);
			}
		} catch {
			/* no webview event target - the subscription degrades to a no-op */
		}
	};

	return {
		arch: Arch,

		cwd: () => CWD,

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
