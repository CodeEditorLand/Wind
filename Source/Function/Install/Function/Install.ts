/**
 * # Wind/Source/Function/Install/Function/Install.ts: installs the Electron-shaped globals on `window.vscode` and `window.preloadGlobals`.
 *
 * @module Function/Install/Function/Install
 *
 * ## Contract
 *
 * - `Install() -> Promise<void>`: returns resolved when `window` is undefined or `polyfillInstalled` is set; otherwise single-flights `Run()`, sets `polyfillInstalled = true` on success, clears `Pending` on failure so a later caller retries, and never rejects.
 * - `Run()` resolves configuration via `ResolveConfiguration()`, installs `InstallDisposableLeakTracker()` when `IsLeakTrackingEnabled()`, assigns `window.preloadGlobals` and `window.vscode` (getter/setter `ipcRenderer` falling back to `window.__IPC_RENDERER__`, `process`, `context`, `webFrame`, `webUtils`, `ipcMessagePort.acquire`), then sets `window.__WIND_PRELOAD_READY__ = true`. Serving the extension-host handshake sets `globalThis.__LAND_EXTHOST_SHIM__ = true` so workbench patches know the shim cannot answer extension-host RPC.
 * - On error `Run()` marks `land:install:error`, calls `Fallback()` (which completes any partially installed `window.vscode` with safe `context`/`webFrame`/`webUtils`/`ipcMessagePort` defaults so the workbench never sees `context.resolveConfiguration` undefined), and rethrows so `Install` clears its barrier for a later retry; `_Trace(Message)` records `performance.mark("land:install:<Message>")` and swallows mark failures.
 *
 * ## Limits
 *
 * - No `console.*` output; failures are observable only through performance marks, the fallback shim and a retry. The fallback context returns static safe defaults, not the real host configuration.
 * - `webFrame.setZoomLevel(level)` caches the level, writes the `--zoom-level` CSS custom property on `document.documentElement`, and forwards `window:setZoom` to Mountain when Tauri invoke is reachable; `webFrame.getZoomLevel()` returns the cached level and `webFrame.readZoomLevel()` queries `window:getZoom`. `webUtils.getPathForFile(file)` returns the host path recorded from Tauri's `tauri://drag-drop` event when its basename matches `file.name`, else `file://<name>`; `Run()` installs that listener once.
 */

import {
	InstallDisposableLeakTracker,
	IsLeakTrackingEnabled,
} from "../../../Service/DisposableLeakTracker.js";

import Channel from "../../../IPC/Channel.js";

import { CreateProcess } from "./CreateProcess.js";

import Fallback from "./Fallback.js";

import { GetPathForFile, InstallPathForFileListener } from "./PathForFile.js";

import ResolveConfiguration from "./ResolveConfiguration.js";

/** Records a `land:install:<Message>` performance mark, ignoring failures. */
const _Trace = (Message: string): void => {
	try {
		performance.mark(`land:install:${Message}`);
	} catch {}
};

/** Resolve the bridge-installed host invoke, or the Tauri invoke outside the host seam. */
const ResolveInvoke = ():
	| ((Command: string, Args?: Record<string, unknown>) => Promise<unknown>)
	| undefined => {
	if (typeof window === "undefined") return undefined;

	const BridgeHost = (globalThis as any).__LAND_HOST__;

	if (
		BridgeHost &&
		BridgeHost.Kind === "GrpcBridge" &&
		typeof BridgeHost.Invoke === "function"
	) {
		return (Command: string, Args?: Record<string, unknown>) =>
			BridgeHost.Invoke(Command, Args);
	}

	if (
		BridgeHost &&
		BridgeHost.Kind === "BrowserBridge" &&
		typeof BridgeHost.Invoke === "function"
	) {
		const Browser = (globalThis as any).__LAND_BROWSER_HOST__;

		if (Browser && typeof Browser.Invoke === "function") {
			return (Command: string, Args?: Record<string, unknown>) =>
				BridgeHost.Invoke(Command, Args);
		}
	}

	const Host = window as any;

	const Invoke =
		Host.__TAURI__?.core?.invoke ??
		Host.__TAURI__?.invoke ??
		Host.__TAURI_INTERNALS__?.invoke;

	return typeof Invoke === "function" ? Invoke : undefined;
};

/** Forward one `window:*` zoom command to Mountain when Tauri is reachable. */
const InvokeWindowZoom = (
	Method: typeof Channel.WindowSetZoom | typeof Channel.WindowGetZoom,

	Params: unknown[],
): Promise<unknown> => {
	const Invoke = ResolveInvoke();

	if (Invoke === undefined) return Promise.resolve(undefined);

	try {
		return Promise.resolve(
			Invoke("MountainIPCInvoke", { method: Method, params: Params }),
		);
	} catch {
		return Promise.resolve(undefined);
	}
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

		InstallPathForFileListener();

		// The live `ipcRenderer` is installed by the workbench IPC shim
		// (`Sky/Source/Function/Polyfill/IPC/Renderer/Shim.ts`) as
		// `window.__IPC_RENDERER__` and `window.vscode.ipcRenderer`. The old
		// stub factory returned `{}` from every `invoke` and was overwritten
		// by that shim; it is retired. Forward to whichever instance is live.
		let IPCRenderer: unknown;

		const Process = CreateProcess(Configuration);

		const InitialZoomLevel = Configuration.zoomLevel;

		/** Last zoom level applied through `webFrame.setZoomLevel`. */
		let CachedZoomLevel =
			typeof InitialZoomLevel === "number" &&
			Number.isFinite(InitialZoomLevel)
				? InitialZoomLevel
				: 0;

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
				getZoomLevel: () => CachedZoomLevel,

				readZoomLevel: async () => {
					try {
						const Level = await InvokeWindowZoom(
							Channel.WindowGetZoom,

							[],
						);

						if (
							typeof Level === "number" &&
							Number.isFinite(Level)
						) {
							CachedZoomLevel = Level;

							return Level;
						}
					} catch {}

					return CachedZoomLevel;
				},

				setZoomLevel: (Level: number) => {
					CachedZoomLevel = Level;

					if (
						typeof document !== "undefined" &&
						document.documentElement
					) {
						document.documentElement.style.setProperty(
							"--zoom-level",

							String(Level),
						);
					}

					void InvokeWindowZoom(Channel.WindowSetZoom, [Level]).catch(
						() => {},
					);
				},
			},

			webUtils: { getPathForFile: (file: File) => GetPathForFile(file) },

			ipcMessagePort: {
				acquire: (ResponseChannel: string, Nonce: string) => {
					_Trace(`acquire:${ResponseChannel}`);

					// Only the extension-host handshake is served here. The
					// shared-process handshake is answered by the IPC renderer
					// polyfill on
					// `send("vscode:createSharedProcessChannelConnection", nonce)`;
					// posting a dead port here would win the nonce race and
					// leave the shared-process channel hanging.
					if (
						!ResponseChannel.includes(
							"startExtensionHostMessagePortResult",
						)
					) {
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
export default (): Promise<void> => {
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
};
