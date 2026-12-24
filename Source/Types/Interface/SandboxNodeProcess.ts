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

export type { default as ProcessMemoryInfo } from "./SandboxNodeProcess/ProcessMemoryInfo.js";

export type { default as SandboxNodeProcess } from "./SandboxNodeProcess/SandboxNodeProcess.js";
