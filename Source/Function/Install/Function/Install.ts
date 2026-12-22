/**
 * # Wind/Source/Function/Install/Function/Install.ts: installs the Electron-shaped globals on `window.vscode` and `window.preloadGlobals`.
 *
 * @module Function/Install/Function/Install
 *
 * ## Contract
 *
 * - `Install() -> Promise<void>`: returns resolved when `window` is undefined or `polyfillInstalled` is set; otherwise single-flights `Run()`, sets `polyfillInstalled = true` on success, clears `Pending` on failure so a later caller retries, and never rejects.
 * - `Run()` resolves configuration via `ResolveConfiguration()`, installs `InstallDisposableLeakTracker()` when `IsLeakTrackingEnabled()`, assigns `window.preloadGlobals` and `window.vscode` (getter/setter `ipcRenderer` falling back to `window.__IPC_RENDERER__`, `process`, `context`, `webFrame`, `webUtils`, `ipcMessagePort.acquire`), then sets `window.__WIND_PRELOAD_READY__ = true`. Serving the extension-host handshake sets `globalThis.__LAND_EXTHOST_SHIM__ = true` so workbench patches know the shim cannot answer extension-host RPC.
 * - On error `Run()` marks `land:install:error`, calls `Fallback()`, and rethrows; `_Trace(Message)` records `performance.mark("land:install:<Message>")` and swallows mark failures.
 *
 * ## Limits
 *
 * - No `console.*` output; failures are observable only through performance marks, the fallback shim and a retry.
 * - `webFrame.setZoomLevel(level)` writes the `--zoom-level` CSS custom property on `document.documentElement` (the browser surface has no native zoom API); `webUtils.getPathForFile(file)` returns `file://<name>`.
 */

import {
	InstallDisposableLeakTracker,
	IsLeakTrackingEnabled,
} from "../../../Service/DisposableLeakTracker.js";

import { CreateProcess } from "./CreateProcess.js";

import { Fallback } from "./Fallback.js";

import { ResolveConfiguration } from "./ResolveConfiguration.js";

/** Records a `land:install:<Message>` performance mark, ignoring failures. */
const _Trace = (Message: string): void => {

	try {
		performance.mark(`land:install:${Message}`);
	} catch {}
};

/** Resolves configuration, attaches the globals, and falls back on failure before rethrowing. */
async function Run(): Promise<void> {

	try {
		_Trace("start");

		// Dev-only leak tracking: flag-gated install, a strict no-op in
		// production (the flag is baked to false and this branch is dead).
		if (IsLeakTrackingEnabled()) {
			InstallDisposableLeakTracker();
		}

		const Configuration = await ResolveConfiguration();

		// The live `ipcRenderer` is installed by the workbench IPC shim
		// (`Sky/Source/Function/Polyfill/IPC/Renderer/Shim.ts`) as
		// `window.__IPC_RENDERER__` and `window.vscode.ipcRenderer`. The old
		// stub factory returned `{}` from every `invoke` and was overwritten
		// by that shim; it is retired. Forward to whichever instance is live.
		let IPCRenderer: unknown;

		const Process = CreateProcess(Configuration);

		const preloadGlobals = {
			get ipcRenderer(): unknown {
				return IPCRenderer ?? (window as any).__IPC_RENDERER__;
			},

			set ipcRenderer(Value: unknown) {
				IPCRenderer = Value;
			},

			process: Process,

			configuration: Configuration,
		};

		(window as any).preloadGlobals = preloadGlobals;

		const Globals: Record<string, unknown> = {
			get ipcRenderer(): unknown {
				return IPCRenderer ?? (window as any).__IPC_RENDERER__;
			},

			set ipcRenderer(Value: unknown) {
				IPCRenderer = Value;
			},

			process: Process,

			context: {
				configuration: () => Configuration,

				resolveConfiguration: async () => Configuration,
			},

			webFrame: {
				setZoomLevel: (Level: number) => {
					if (
						typeof document !== "undefined" &&
						document.documentElement
					) {
						document.documentElement.style.setProperty(
							"--zoom-level",

							String(Level),
						);
					}
				},
			},

			webUtils: { getPathForFile: (file: File) => `file://${file.name}` },

			ipcMessagePort: {
				acquire: (ResponseChannel: string, Nonce: string) => {
					_Trace(`acquire:${ResponseChannel}`);

					const IsExtensionHost = ResponseChannel.includes(
						"startExtensionHostMessagePortResult",
					);

					// Only the extension-host handshake is served here. The
					// shared-process handshake is answered by the IPC renderer
					// polyfill on
					// `send("vscode:createSharedProcessChannelConnection", nonce)`;
					// posting a dead port here would win the nonce race and
					// leave the shared-process channel hanging.
					if (!IsExtensionHost) {
						return;
					}

					// This shim fakes the Ready/Initialized handshake and does
					// not answer extension-host RPC; mark the shim so workbench
					// patches (e.g. the save participant) skip RPC waits.
					(
						globalThis as unknown as {
							__LAND_EXTHOST_SHIM__?: boolean;
						}
					).__LAND_EXTHOST_SHIM__ = true;

					const { port1, port2 } = new MessageChannel();

					window.postMessage(Nonce, "*", [port2]);

					port1.start();

					{
						let Done = false;

						port1.onmessage = (Event: MessageEvent) => {
							if (Done) return;

							const Data = Event.data;

							if (
								(Data instanceof ArrayBuffer
									? Data.byteLength
									: Data instanceof Uint8Array
										? Data.byteLength
										: 0) > 1
							) {
								Done = true;

								port1.postMessage(new Uint8Array([1]));
							}
						};

						setTimeout(() => {
							port1.postMessage(new Uint8Array([2]));
						}, 50);
					}
				},
			},
		};

		(window as any).vscode = Globals;

		(window as any).__WIND_PRELOAD_READY__ = true;

		_Trace("done");
	} catch (error: unknown) {
		try {
			performance.mark(`land:install:error`);
		} catch {}

		Fallback();

		// Re-throw so the single-flight wrapper can clear its pending promise and
		// let a later caller retry. `Install` itself still never rejects.
		throw error;
	}
}

/** Single-flight promise for an in-progress install; cleared when `Run` fails. */
let Pending: Promise<void> | undefined;

/**
 * Install the Electron-shaped globals exactly once.
 *
 * `polyfillInstalled` used to be set before the first await, so a second caller
 * saw "installed" while `ResolveConfiguration()` was still running and could
 * read `window.vscode` before it existed. The promise is the barrier; the flag
 * is set only once the globals are attached.
 */
export default function Install(): Promise<void> {

	if (typeof window === "undefined") return Promise.resolve();

	const Flag = window as unknown as { polyfillInstalled?: boolean };

	if (Flag.polyfillInstalled) return Promise.resolve();

	return (Pending ??= Run().then(
		() => {
			Flag.polyfillInstalled = true;
		},

		() => {
			// `Run` already invoked `Fallback()`; clear the barrier so a later
			// caller retries instead of inheriting a failed install.
			Pending = undefined;
		},
	));
}
