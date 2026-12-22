/**
 * # Wind/Source/Types/Interface/SandboxNodeProcess.ts: Node-like process surface exposed to the sandbox.
 *
 * @module Types/Interface/SandboxNodeProcess
 *
 * @see {@link Types/Interface/ProcessEnvironment} Related environment interface
 * @category Interface
 *
 * ## Contract
 *
 * - Exposes `platform`, `arch`, `env`, `versions`, `cwd()`, `shellEnv()`, `getProcessMemoryInfo()` and `on()` as readonly members.
 * - `on` accepts only `"uncaughtException"` or `"unhandledRejection"`.
 *
 * ## Limits
 *
 * - Interface only; it does not define when `versions` or `env` are populated.
 */

import type { ProcessEnvironment } from "./ProcessEnvironment.js";

/**
 * Memory figures reported by `getProcessMemoryInfo()`.
 */
export interface ProcessMemoryInfo {

	/** Private bytes held by the process. */
	readonly private: number;

	/** Resident set size in bytes. */
	readonly residentSet: number;

	/** Shared bytes with other processes. */
	readonly shared: number;
}

/**
 * Process surface mirroring `vs/base/parts/sandbox/electron-browser/globals.ts`.
 */
export interface SandboxNodeProcess {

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
