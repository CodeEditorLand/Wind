/**
 * # Wind/Source/Preload.ts: installs the `window.vscode` shim and its IPC, port, process and web helpers.
 *
 * @module Preload
 *
 * ## Contract
 *
 * - On a Tauri host (`window.__TAURI__` defined), installs `window.vscode = Globals` and dispatches `land-preload-ready`; on any other host it logs a skip and installs nothing.
 * - `ipcRenderer.invoke` forwards to Tauri's `invoke`; `on`/`once` register a listener per call tracked by identity; `removeListener` and `removeAllListeners` dispose the matching registrations.
 * - `ipcMessagePort.acquire(responseChannel, nonce)` creates a `MessageChannel`, posts `port2` to the window under `nonce`, sends Ready (byte 2), treats a message longer than 1 byte as the init data, forwards it to Mountain as `cocoon:extensionHostMessage`, and replies Initialized (byte 1). Replies from Cocoon arrive on the `cocoon:extensionHostReply` Tauri event, subscribed through `__TAURI__.event.listen` or the imported `listen` when only `__TAURI_INTERNALS__` exists.
 * - `process` starts from `navigator` observations and adopts `platform`, `arch`, `userEnv`, `versions` and `cwd` from `MountainGetWorkbenchConfiguration` when `context.configuration()` resolves.
 * - `_PreloadShimLog` sends one `RenderDevLog` invoke tagged `preload-shim` when a Tauri invoke is reachable.
 *
 * ## Limits
 *
 * - `webFrame.setZoomLevel` caches the level, writes the `--zoom-level` CSS custom property as a browser fallback, and forwards `window:setZoom` to Mountain through `MountainIPCInvoke`; `webFrame.getZoomLevel` returns the cached level and `webFrame.readZoomLevel` queries `window:getZoom`.
 * - `webUtils.getPathForFile` returns the host path recorded from Tauri's `tauri://drag-drop` event when its basename matches `file.name`, else `file://<name>`; the drag-drop listener is installed once on a Tauri host.
 * - `process.on("uncaughtException" | "unhandledRejection", callback)` subscribes to the webview's `error` / `unhandledrejection` events (other event names are ignored); `getProcessMemoryInfo` resolves zeroed figures when the invoke fails.
 * - `ipcRenderer.on` and `once` return the internal subscription record; `once` also passes the whole event when the payload is falsy.
 */

import { invoke as tauriInvoke } from "@tauri-apps/api/core";

import { emit, listen } from "@tauri-apps/api/event";

import IPCChannel from "./IPC/Channel.js";

import {
	GetPathForFile,
	InstallPathForFileListener,
} from "./Function/Install/Function/PathForFile.js";

// ============================================================================
// Atom: Subscription registry
// ============================================================================
//
// One record per registration, keyed by identity rather than by channel. The
// channel-keyed map this replaces lost every subscription but the last on a
// channel, and `once()` never registered at all, so `removeListener` could not
// reach it even in principle.

/** One registered listener, tracked by identity so disposal is exact. */
type Subscription = {

	Channel: string;

	Listener: (event: unknown, ...args: unknown[]) => void;

	Release: () => void;

	Disposed: boolean;
};

/** Every live or pending subscription in this document. */
const Subscriptions = new Set<Subscription>();

/// Dispose one subscription. Idempotent, and a disposal requested before
/// registration resolves is honoured when it does.
const Dispose = (Each: Subscription) => {

	if (Each.Disposed) return;

	Each.Disposed = true;

	Subscriptions.delete(Each);

	Each.Release();
};

/// Register one listener and return its subscription.
///
/// `Once` disposes the record before the listener runs, so a re-entrant emit
/// cannot deliver twice and a listener that throws has already released its
/// registration. An event that arrives before `listen` resolves is handled by
/// the `Disposed` check in the promise: the late handle is released at once.
const Register = (
	Channel: string,

	Listener: (event: unknown, ...args: unknown[]) => void,

	Once: boolean,
): Subscription => {

	const Each: Subscription = {
		Channel,

		Disposed: false,

		Listener,

		Release: () => {},
	};

	Subscriptions.add(Each);

	listen(Channel, ((Event: unknown) => {
		if (Once) Dispose(Each);

		const Payload = (Event as { payload?: unknown })?.payload;

		Listener(Event, Once ? Payload || Event : Payload);
	}) as any).then((Unlisten) => {
		Each.Release = Unlisten;

		if (Each.Disposed) Unlisten();
	});

	return Each;
};

// ============================================================================
// Atom: Tauri Availability Check
// ============================================================================

/** True when the page is running inside the Tauri host. */
const IsTauri =
	typeof window !== "undefined" && (window as any).__TAURI__ !== undefined;

// ============================================================================
// Atom: IPC Renderer (minimal wrapper)
// ============================================================================

/** Channel-based IPC surface backed by Tauri's `invoke`, `emit` and `listen`. */
const ipcRenderer = {

	/** Forward one `invoke` to Tauri, passing zero, one or many positional arguments. */
	invoke: async (channel: string, ...args: unknown[]): Promise<unknown> => {
		return tauriInvoke(
			channel,

			args.length === 0
				? undefined
				: args.length === 1
					? (args[0] as import("@tauri-apps/api/core").InvokeArgs)
					: (args as import("@tauri-apps/api/core").InvokeArgs),
		) as Promise<unknown>;
	},

	/** Register a persistent listener for `channel` and return its subscription. */
	on: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => Register(channel, listener, false),

	/** Register a one-shot listener for `channel` and return its subscription. */
	once: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => Register(channel, listener, true),

	/** Dispose every subscription registered on `channel`. */
	removeAllListeners: (channel: string) => {
		for (const Each of Subscriptions) {
			if (Each.Channel === channel) {
				Dispose(Each);
			}
		}
	},

	/** Dispose the subscription on `channel` whose listener is `listener`. */
	removeListener: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => {
		for (const Each of Subscriptions) {
			if (Each.Channel === channel && Each.Listener === listener) {
				Dispose(Each);
			}
		}
	},

	/** Emit `channel` through Tauri, sending one argument as-is or several as an array. */
	send: (channel: string, ...args: unknown[]) => {
		emit(channel, args.length === 1 ? args[0] : args);
	},
};

// ============================================================================
// Atom: MessagePort
// ============================================================================

/** MessagePort handshake used by the workbench's extension host bootstrap. */
const ipcMessagePort = {

	/** Create a port pair, post `port2` under `nonce`, and drive the Ready/Initialized handshake on `port1`. */
	acquire: (responseChannel: string, nonce: string) => {
		// Create an in-memory MessageChannel.
		// port2 is posted to the window so acquirePort() (ipc.mp.ts) picks it up
		// via its window 'message' listener (filters e.data === nonce && e.ports[0]).
		// port1 implements a minimal extension host handshake so VS Code
		// does not hang for 60 s waiting for Ready / Initialized.
		const { port1, port2 } = new MessageChannel();

		// acquirePort() filters: e.data === nonce && e.source === window
		window.postMessage(nonce, "*", [port2]);

		port1.start();

		let HandshakeComplete = false;

		let MessageCount = 0;

		const ForwardToMountain = (Data: ArrayBuffer | Uint8Array) => {
			// Forward binary extension host protocol messages to Mountain
			// for relay to Cocoon via gRPC. Mountain will handle decoding.
			const Invoke =
				(window as any).__TAURI__?.core?.invoke ??
				(window as any).__TAURI__?.invoke ??
				(window as any).__TAURI_INTERNALS__?.invoke;

			if (typeof Invoke === "function") {
				Invoke("MountainIPCInvoke", {
					method: "cocoon:extensionHostMessage",
					params: [
						{
							data:
								Data instanceof Uint8Array
									? Array.from(Data)

									: Array.from(new Uint8Array(Data)),
							responseChannel,
						},
					],
				}).catch(() => {});
			}
		};

		port1.onmessage = (Event: MessageEvent) => {
			const Data = Event.data;

			const Length =
				Data instanceof ArrayBuffer
					? Data.byteLength
					: Data instanceof Uint8Array
						? Data.byteLength
						: typeof Data === "object" && Data?.byteLength
							? Data.byteLength
							: 0;

			if (!HandshakeComplete) {
				// The first large message from VS Code is the init data
				// (JSON-encoded IExtensionHostInitData wrapped in VSBuffer).
				// Any message with byteLength > 1 is init data; single-byte
				// messages are control (Ready=2, Initialized=1, Terminate=3).
				if (Length > 1) {
					HandshakeComplete = true;

					try {
						performance.mark(
							"land:exthost:handshake:init-data-received",

							{
								detail: { bytes: Length },
							},
						);
					} catch {}

					// Log init data summary for debugging
					try {
						const Bytes =
							Data instanceof Uint8Array
								? Data
								: new Uint8Array(Data);

						_PreloadShimLog(
							`[Extension Host] Init data received: ${Length} bytes, preview: ${new TextDecoder()
								.decode(Bytes.slice(0, 500))
								.slice(0, 200)}`,
						);
					} catch {}

					// Forward init data to Mountain for Cocoon
					ForwardToMountain(
						Data instanceof Uint8Array
							? Data
							: new Uint8Array(Data),
					);

					// MessageType.Initialized → byte 1
					port1.postMessage(new Uint8Array([1]));

					try {
						performance.mark(
							"land:exthost:handshake:initialized-sent",
						);
					} catch {}

					_PreloadShimLog(
						"[Extension Host] Handshake complete - Initialized sent",
					);
				} else {
					_PreloadShimLog(
						`[Extension Host] Handshake: ignoring control byte ${Length > 0 ? new Uint8Array(Data instanceof ArrayBuffer ? Data : Data)[0] : "empty"}`,
					);
				}

				return;
			}

			// Post-handshake: forward extension host protocol messages (RPC)
			MessageCount++;

			try {
				performance.mark(`land:exthost:rpc:${MessageCount}`, {
					detail: { bytes: Length },
				});
			} catch {}

			if (MessageCount <= 5) {
				// Log first few RPC messages for debugging
				try {
					const Bytes =
						Data instanceof Uint8Array
							? Data
							: new Uint8Array(Data);

					_PreloadShimLog(
						`[Extension Host] RPC #${MessageCount}: ${Length} bytes, preview: ${new TextDecoder()
							.decode(Bytes.slice(0, 200))
							.slice(0, 150)}`,
					);
				} catch {}
			}

			if (Length > 0) {
				ForwardToMountain(
					Data instanceof Uint8Array ? Data : new Uint8Array(Data),
				);
			}
		};

		// Listen for Cocoon → workbench messages via Tauri events. The global
		// `__TAURI__.event.listen` exists only with `withGlobalTauri`; the
		// imported `listen` reaches `__TAURI_INTERNALS__` in every Tauri v2 page.
		const TauriListen = (window as any).__TAURI__?.event?.listen;

		const OnReply = (Event: { payload?: { data?: number[] } }) => {
			if (Event?.payload?.data) {
				port1.postMessage(new Uint8Array(Event.payload.data));
			}
		};

		if (typeof TauriListen === "function") {
			TauriListen("cocoon:extensionHostReply", OnReply).catch(() => {});
		} else {
			listen("cocoon:extensionHostReply", OnReply as any).catch(() => {});
		}

		// Send Ready after a tick so VS Code's onMessage listener is registered.
		// MessageType.Ready → byte 2
		setTimeout(() => {
			port1.postMessage(new Uint8Array([2]));

			try {
				performance.mark("land:exthost:handshake:ready-sent");
			} catch {}

			_PreloadShimLog(
				"[Extension Host] Ready sent on MessagePort, waiting for init data...",
			);
		}, 50);
	},
};

// ============================================================================
// Atom: WebFrame
// ============================================================================

/** Last zoom level applied through `webFrame.setZoomLevel`. */
let CachedZoomLevel = 0;

/** Zoom control surface: native `window:setZoom` through Mountain with the `--zoom-level` CSS custom property as fallback. */
const webFrame = {

	setZoomLevel: (level: number) => {
		CachedZoomLevel = level;

		// CSS fallback for hosts without the Mountain zoom command.
		document.documentElement.style.setProperty(
			"--zoom-level",

			String(level),
		);

		void tauriInvoke("MountainIPCInvoke", {
			method: IPCChannel.WindowSetZoom,

			params: [level],
		}).catch(() => {});
	},

	getZoomLevel: () => CachedZoomLevel,

	readZoomLevel: async () => {
		try {
			const Level = await tauriInvoke<number>("MountainIPCInvoke", {
				method: IPCChannel.WindowGetZoom,

				params: [],
			});

			if (typeof Level === "number" && Number.isFinite(Level)) {
				CachedZoomLevel = Level;

				return Level;
			}
		} catch {}

		return CachedZoomLevel;
	},
};

// ============================================================================
// Atom: Process (environment and info)
// ============================================================================
//
// The values come from Mountain's sandbox configuration (`platform`, `arch`,
// `versions`, `VSCODE_CWD`), which is the same payload the workbench boots
// from. Until the configuration promise resolves the object exposes the
// values the browser can observe on its own (platform from `navigator`,
// chrome from the user agent); nothing is a hardcoded constant.

/** Map `navigator.platform` to a Node platform name (`win32`, `darwin`, `linux` or `unknown`). */
const DetectPlatform = (): string => {

	const Raw = (navigator.platform || "").toLowerCase();

	if (Raw.includes("win")) return "win32";

	if (Raw.includes("mac")) return "darwin";

	if (Raw.includes("linux")) return "linux";

	return "unknown";
};

/** Process surface seeded from browser-observable values until the host configuration resolves. */
const process = {

	arch: "unknown",

	cwd: () => "/",

	env: {} as Record<string, string | undefined>,

	getProcessMemoryInfo: async () => {
		try {
			return await tauriInvoke<{
				workingSetSize: number;

				peakWorkingSetSize: number;

				privateBytes: number;

				sharedBytes: number;
			}>("process_get_memory_info", {});
		} catch {
			return {
				peakWorkingSetSize: 0,

				privateBytes: 0,

				sharedBytes: 0,

				workingSetSize: 0,
			};
		}
	},

	on: (type: string, callback: (error: Error) => void) => {
		try {
			if (typeof window === "undefined") return;

			if (type === "uncaughtException") {
				window.addEventListener("error", (Event: ErrorEvent) => {
					callback(
						Event.error instanceof Error
							? Event.error
							: new Error(Event.message || "Uncaught exception"),
					);
				});
			} else if (type === "unhandledRejection") {
				window.addEventListener(
					"unhandledrejection",
					(Event: PromiseRejectionEvent) => {
						callback(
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
	},

	platform: DetectPlatform(),

	shellEnv: async () => process.env,

	versions: {
		chrome: navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || "unknown",

		electron: "unknown",

		node: "unknown",
	} as Record<string, string>,
};

// ============================================================================
// Atom: Configuration (fetched from Mountain)
// ============================================================================

/** Cached result of `MountainGetWorkbenchConfiguration`. */
let CachedConfiguration: any = null;

/// Adopt the runtime facts Mountain reports once the sandbox configuration
/// resolves: platform, architecture, versions and the working directory.
const AdoptConfiguration = (Config: any): void => {

	if (!Config || typeof Config !== "object") return;

	if (typeof Config.platform === "string" && Config.platform) {
		process.platform = Config.platform;
	}

	if (typeof Config.arch === "string" && Config.arch) {
		process.arch = Config.arch;
	}

	if (Config.userEnv && typeof Config.userEnv === "object") {
		process.env = Config.userEnv as Record<string, string | undefined>;
	}

	if (Config.versions && typeof Config.versions === "object") {
		for (const [Key, Value] of Object.entries(Config.versions)) {
			if (typeof Value === "string") {
				process.versions[Key] = Value;
			}
		}
	}

	if (
		typeof Config.zoomLevel === "number" &&
		Number.isFinite(Config.zoomLevel)
	) {
		CachedZoomLevel = Config.zoomLevel;
	}

	const Cwd =
		typeof Config.VSCODE_CWD === "string" && Config.VSCODE_CWD
			? Config.VSCODE_CWD
			: typeof Config.appRoot === "string" && Config.appRoot
				? Config.appRoot
				: null;

	if (Cwd) {
		process.cwd = () => Cwd;
	}
};

/** Configuration accessors backed by `MountainGetWorkbenchConfiguration`. */
const context = {

	/** Fetch and cache the workbench configuration, adopting it into `process` on first success. */
	configuration: async () => {
		if (CachedConfiguration) return CachedConfiguration;

		try {
			const Config = await tauriInvoke(
				"MountainGetWorkbenchConfiguration",
			);

			CachedConfiguration = Config;

			AdoptConfiguration(Config);

			return Config;
		} catch (error) {
			throw error;
		}
	},

	/** Alias for `configuration()`. */
	resolveConfiguration: async () => {
		return context.configuration();
	},
};

// ============================================================================
// Atom: WebUtils
// ============================================================================

/** File helper surface that fabricates `file://<name>` paths. */
const webUtils = {

	getPathForFile: (file: File): string => GetPathForFile(file),
};

// ============================================================================
// Atom: Globals Assembly
// ============================================================================

/** The object installed on `window.vscode` when the Tauri host is present. */
const Globals = {

	context,

	ipcMessagePort,

	ipcRenderer,

	process,

	webFrame,

	webUtils,
};

// ============================================================================
// Atom: Expose to window
// ============================================================================

// `preload-shim` diagnostic tag: fire-and-forget line into Mountain's
// dev-log file sink so `Trace=preload-shim` surfaces exactly when
// `window.vscode` is populated and with which global keys. Silent until
// Tauri is mounted - the legacy `else` branch stayed empty historically;
// emitting there would claim preload success in the Astro SSR pass where
// `window` is a Node polyfill and the shim isn't really in effect.
const _PreloadShimLog = (Message: string): void => {

	try {
		const Internals = (window as any).__TAURI_INTERNALS__;

		const Invoke =
			(window as any).__TAURI__?.core?.invoke ??
			(window as any).__TAURI__?.invoke ??
			Internals?.invoke;

		if (typeof Invoke !== "function") return;

		Invoke("RenderDevLog", {
			Message,
			Tag: "preload-shim",
			message: Message,
			tag: "preload-shim",
		}).catch(() => {});
	} catch {}
};

if (IsTauri) {

	InstallPathForFileListener();

	(window as any).vscode = Globals;

	_PreloadShimLog(
		`[Preload] window.vscode installed keys=${Object.keys(Globals).join(",")}`,
	);

	// Dispatch ready event
	window.dispatchEvent(new Event("land-preload-ready"));
} else {

	_PreloadShimLog("[Preload] skipped non-Tauri host");
}

// Export for type checking
export type {};
