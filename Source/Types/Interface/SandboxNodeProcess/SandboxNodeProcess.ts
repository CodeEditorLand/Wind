/**
 * Process surface mirroring `vs/base/parts/sandbox/electron-browser/globals.ts`.
 */

import type ProcessMemoryInfo from "./ProcessMemoryInfo.js";

import type ProcessEnvironment from "../ProcessEnvironment.js";

export default interface Interface {

	/** Host platform identifier. */
	readonly platform: NodeJS.Platform;

	/** Host CPU architecture. */
	readonly arch: string;

	/** Environment variables visible to the sandbox. */
	readonly env: ProcessEnvironment;

	/** Version strings reported by the host. */
	readonly versions: {
		/** Node.js version. */
		readonly node: string;

		/** Chromium version. */
		readonly chrome: string;

		/** Electron compatibility version. */
		readonly electron: string;
	};

	/** Current working directory of the host process. */
	readonly cwd: () => string;

	/** Resolve the shell environment variables. */
	readonly shellEnv: () => Promise<ProcessEnvironment>;

	/** Report process memory figures. */
	readonly getProcessMemoryInfo: () => Promise<ProcessMemoryInfo>;

	/** Register a process error listener. */
	readonly on: (
		type: "uncaughtException" | "unhandledRejection",

		callback: (error: Error) => void,
	) => void;
}
