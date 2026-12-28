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
 * - `CreateProcess(Configuration) -> ISandboxNodeProcess`: returns a renderer process whose `platform`, `arch`, `execPath`, `cwd()` and `versions` come from the host configuration (`platform`, `arch`, `execPath`, `VSCODE_CWD`/`cwd`, `versions`) when present, falling back to the browser-observable defaults: `platform`/`arch` derived from `navigator.platform`/`navigator.userAgent` (`MacIntel` -> `darwin`, `Win32` -> `win32`, `Linux x86_64` -> `linux`, else `"unknown"`), `execPath: "/"`, `cwd()` returning `"/"`, versions `node: "20.0.0"`, `electron: "0.0.0"` and `chrome` parsed from `navigator.userAgent`'s `Chrome/<n>` token or `"0"`; `env` is a fresh copy of `Configuration.userEnv` with Windows case-variant names collapsed to one entry per variable.
 * - `getProcessMemoryInfo` calls Tauri's direct `process_get_memory_info` command when `__TAURI__.core.invoke`, `__TAURI__.invoke` or `__TAURI_INTERNALS__.invoke` is reachable, normalising `{ private, residentSet, shared }` (or the Electron `privateBytes`/`workingSetSize`/`sharedBytes` aliases) and resolving zeroed counters when the invoke is unavailable or fails.
 * - `shellEnv` resolves that same normalized `userEnv` copy (one value per variable, so a Windows host `Path` cannot coexist with a fallback `PATH`); `on("uncaughtException" | "unhandledRejection", callback)` subscribes to the webview's `error` / `unhandledrejection` events and normalises the reason to an `Error`; other event names are ignored.
 *
 * ## Limits
 *
 * - `on` adds one webview listener per call and never removes it; `chrome` falls back to `"0"` when the user agent has no Chrome token.
 */

export type { default as ISandboxConfiguration } from "./CreateProcess/ISandboxConfiguration.js";

export type { default as ISandboxNodeProcess } from "./CreateProcess/ISandboxNodeProcess.js";

export { default as CreateProcess } from "./CreateProcess/CreateProcess.js";
