/**
 * # Wind/Source/Function/Install/Function/Fallback.ts: graceful degradation when Wind's preload install fails.
 *
 * @module Function/Install/Function/Fallback
 *
 * @see {@link Function/Install/Function/Install} Main installation function
 * @category Function
 *
 * ## Contract
 *
 * - `Fallback() -> void`: when `window.legacyBridge` is defined, assigns it to `window.vscode` and then completes the surface described below.
 * - Otherwise, when `window.vscode` is undefined, installs a minimal shim with `ipcRenderer` methods (`invoke` rejects with `Wind preload fallback: no IPC bridge available` instead of resolving an empty ack; `on`/`once`/`removeListener` return `{}`; `removeAllListeners`/`send` are no-ops) and a `process` whose `platform`/`arch` come from the webview's navigator (`MacIntel` -> `darwin`, `Win32` -> `win32`, `Linux x86_64` -> `linux`) rather than a hardcoded `"web"`.
 * - In every branch, completes the installed surface without replacing an existing `window.vscode` object or an existing member: a missing `context` becomes `{ configuration: () => SafeConfiguration(), resolveConfiguration: async () => SafeConfiguration() }` (a partial `context` keeps its existing functions and gains the missing ones), a missing `webFrame` gets cached/no-op zoom methods (`getZoomLevel`/`readZoomLevel`/`setZoomLevel`), a missing `webUtils.getPathForFile` maps dropped files, a missing `ipcMessagePort.acquire` gets the Cocoon-backed extension-host relay, and missing `ipcRenderer`/`process` get the minimal shim / navigator-derived `{ platform, arch }`.
 * - Sets `window.preloadGlobals` to `{ ipcRenderer, process, configuration }` when it is null/undefined (or fills missing members of an existing object) so the workbench never observes a half-installed preload.
 *
 * ## Limits
 *
 * - Does not replace an existing `window.vscode` object; the safe context is static defaults and the fallback `ipcRenderer` never delivers events or reaches Mountain, so every fallback `invoke` rejects. The extension-host port still relays through `MountainIPCInvoke` when Tauri is reachable. `Install` clears its single-flight barrier after a failure, so a later call can retry and replace the fallback surface with the real globals.
 */

import type { ISandboxConfiguration } from "./CreateProcess.js";

import { GetPathForFile } from "./PathForFile.js";

import { DetectArch, DetectPlatform } from "./Platform.js";

import SafeConfiguration from "./SafeConfiguration.js";

import AcquireExtensionHostPort from "../../MessagePort/AcquireExtensionHostPort.js";

/** Minimal `ipcRenderer` shim whose `invoke` rejects instead of resolving an empty ack. */
const CreateIPCRenderer = (): Record<string, unknown> => ({
	invoke: async () => {
		throw new Error("Wind preload fallback: no IPC bridge available");
	},

	on: () => ({}),

	once: () => ({}),

	removeAllListeners: () => {},

	removeListener: () => ({}),

	send: () => {},
});

/** The fallback `context` accessors backed by one safe configuration. */
const CreateContext = (
	Configuration: ISandboxConfiguration,
): Record<string, unknown> => ({
	configuration: () => Configuration,

	resolveConfiguration: async () => Configuration,
});

/**
 * Installs the legacy bridge as `window.vscode`, or a minimal no-op VSCode shim when neither exists.
 */
export default (): void => {

	const Window = window as any;

	const Configuration = SafeConfiguration();

	/** Minimal `process` surface with host facts the webview can observe. */
	const CreateProcessShim = (): Record<string, string> => ({
		arch: DetectArch(),

		platform: DetectPlatform(),
	});

	let VSCode: unknown = Window.vscode;

	if (typeof Window.legacyBridge !== "undefined") {
		VSCode = Window.legacyBridge;
	} else if (VSCode === undefined || VSCode === null) {
		VSCode = {
			ipcRenderer: CreateIPCRenderer(),

			process: CreateProcessShim(),
		};
	}

	Window.vscode = VSCode;

	if (!VSCode || typeof VSCode !== "object") return;

	const Target = VSCode as Record<string, unknown>;

	if (Target["ipcRenderer"] === undefined || Target["ipcRenderer"] === null)

		Target["ipcRenderer"] = CreateIPCRenderer();

	if (Target["process"] === undefined || Target["process"] === null)

		Target["process"] = CreateProcessShim();

	const ExistingContext = Target["context"];

	if (ExistingContext && typeof ExistingContext === "object") {
		const Context = ExistingContext as Record<string, unknown>;

		if (typeof Context["configuration"] !== "function")

			Context["configuration"] = () => Configuration;

		if (typeof Context["resolveConfiguration"] !== "function")

			Context["resolveConfiguration"] = async () => Configuration;
	} else {
		Target["context"] = CreateContext(Configuration);
	}

	const ExistingFrame = Target["webFrame"];

	if (ExistingFrame && typeof ExistingFrame === "object") {
		const Frame = ExistingFrame as Record<string, unknown>;

		if (typeof Frame["getZoomLevel"] !== "function")

			Frame["getZoomLevel"] = () => 0;

		if (typeof Frame["readZoomLevel"] !== "function")

			Frame["readZoomLevel"] = async () => 0;

		if (typeof Frame["setZoomLevel"] !== "function")

			Frame["setZoomLevel"] = () => {};
	} else {
		Target["webFrame"] = {
			getZoomLevel: () => 0,

			readZoomLevel: async () => 0,

			setZoomLevel: () => {},
		};
	}

	const ExistingWebUtils = Target["webUtils"];

	if (ExistingWebUtils && typeof ExistingWebUtils === "object") {
		const WebUtils = ExistingWebUtils as Record<string, unknown>;

		if (typeof WebUtils["getPathForFile"] !== "function")

			WebUtils["getPathForFile"] = (File: File) => GetPathForFile(File);
	} else {
		Target["webUtils"] = {
			getPathForFile: (File: File) => GetPathForFile(File),
		};
	}

	const ExistingPort = Target["ipcMessagePort"];

	if (ExistingPort && typeof ExistingPort === "object") {
		const Port = ExistingPort as Record<string, unknown>;

		if (typeof Port["acquire"] !== "function") {
			Port["acquire"] = AcquireExtensionHostPort;
		}
	} else {
		Target["ipcMessagePort"] = { acquire: AcquireExtensionHostPort };
	}

	const ExistingPreload = Window.preloadGlobals;

	if (!ExistingPreload || typeof ExistingPreload !== "object") {
		Window.preloadGlobals = {
			get ipcRenderer(): unknown {
				return Window.vscode?.ipcRenderer;
			},

			process: Target["process"],

			configuration: Configuration,
		};
	} else {
		const Preload = ExistingPreload as Record<string, unknown>;

		if (Preload["configuration"] === undefined)

			Preload["configuration"] = Configuration;

		if (Preload["process"] === undefined)

			Preload["process"] = Target["process"];
	}
};
