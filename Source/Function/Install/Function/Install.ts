/**
 * @module Function/Install/Function/Install
 *
 * Main entry point for Wind polyfill installation.
 * Creates and attaches Electron API shims to window.vscode.
 *
 * Zero console.* output. Dev tracing via performance.mark().
 */

import {
	InstallDisposableLeakTracker,
	IsLeakTrackingEnabled,
} from "../../../Service/DisposableLeakTracker.js";
import { CreateProcess } from "./CreateProcess.js";
import { Fallback } from "./Fallback.js";
import { ResolveConfiguration } from "./ResolveConfiguration.js";

const _Trace = (Message: string): void => {
	try {
		performance.mark(`land:install:${Message}`);
	} catch {}
};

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

			webFrame: { setZoomLevel: () => {} },

			webUtils: { getPathForFile: (file: File) => file.name },

			ipcMessagePort: {
				acquire: (ResponseChannel: string, Nonce: string) => {
					_Trace(`acquire:${ResponseChannel}`);

					const IsExtensionHost = ResponseChannel.includes(
						"startExtensionHostMessagePortResult",
					);

					const { port1, port2 } = new MessageChannel();

					window.postMessage(Nonce, "*", [port2]);

					if (IsExtensionHost) {
						port1.start();

						let Done = false;

						port1.onmessage = (Event: MessageEvent) => {
							if (Done) return;

							const Data = Event.data;

							const Length =
								Data instanceof ArrayBuffer
									? Data.byteLength
									: Data instanceof Uint8Array
										? Data.byteLength
										: 0;

							if (Length > 1) {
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
