/**
 * # Wind/Source/Preload.ts: installs the `window.vscode` shim and its IPC, port, process and web helpers.
 *
 * @module Preload
 *
 * ## Contract
 *
 * - On a Tauri host (`window.__TAURI__` defined), installs `window.vscode = Globals` and dispatches `land-preload-ready`; on any other host it logs a skip and installs nothing.
 * - `ipcRenderer.invoke` forwards to Tauri's `invoke`; `on`/`once` register a listener per call tracked by identity; `removeListener` and `removeAllListeners` dispose the matching registrations.
 * - `ipcMessagePort.acquire(responseChannel, nonce)` creates a `MessageChannel`, posts `port2` to the window under `nonce`, sends Ready (byte 2), treats a message longer than 1 byte as the renderer's init data, replies Initialized (byte 1) locally, and forwards only post-handshake RPC frames to Mountain as `cocoon:extensionHostMessage`. Replies from Cocoon arrive on the `cocoon:extensionHostReply` Tauri event, subscribed through `__TAURI__.event.listen` or the imported `listen` when only `__TAURI_INTERNALS__` exists; frames that arrive before Initialized are queued and delivered after it.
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

import { ReplaceEnvironment } from "@codeeditorland/common/Generated/EnvironmentRegistry/Reader.js";

import { invoke as tauriInvoke } from "@tauri-apps/api/core";

import { emit, listen } from "@tauri-apps/api/event";

import {
	GetPathForFile,
	InstallPathForFileListener,
} from "./Function/Install/Function/PathForFile.js";

import { DetectPlatform } from "./Function/Install/Function/Platform.js";

import AcquireExtensionHostPort from "./Function/MessagePort/AcquireExtensionHostPort.js";

import {
	WindowGetZoom,
	WindowSetZoom,
} from "./IPC/Channel.Constants.js";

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
	typeof window !== "undefined" &&
	((window as any).__TAURI__ !== undefined ||
		(window as any).__TAURI_INTERNALS__ !== undefined);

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
	/** Create the Cocoon-backed extension-host port and relay its RPC frames. */
	acquire: AcquireExtensionHostPort,
};

// ============================================================================
// Atom: WebFrame
// ============================================================================

/** Last zoom level applied through `webFrame.setZoomLevel`. */
let CachedZoomLevel = 0;

/** Zoom control surface: native `window:setZoom` through Mountain with the `--zoom-level` CSS custom property as fallback. */
const webFrame = {
	getZoomLevel: () => CachedZoomLevel,

	readZoomLevel: async () => {
		try {
			const Level = await tauriInvoke<number>("MountainIPCInvoke", {
				method: WindowGetZoom,

				params: [],
			});

			if (typeof Level === "number" && Number.isFinite(Level)) {
				CachedZoomLevel = Level;

				return Level;
			}
		} catch {}

		return CachedZoomLevel;
	},

	setZoomLevel: (level: number) => {
		CachedZoomLevel = level;

		// CSS fallback for hosts without the Mountain zoom command.
		document.documentElement.style.setProperty(
			"--zoom-level",

			String(level),
		);

		void tauriInvoke("MountainIPCInvoke", {
			method: WindowSetZoom,

			params: [level],
		}).catch(() => {});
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

/** Environment record exposed on the process shim; seeded empty until Mountain's configuration resolves. */
const ProcessEnvironment: Record<string, string | undefined> = {};

/** Process surface seeded from browser-observable values until the host configuration resolves. */
const process = {
	arch: "unknown",

	cwd: () => "/",

	env: ProcessEnvironment,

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

	shellEnv: async () => ProcessEnvironment,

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
		ReplaceEnvironment(
			ProcessEnvironment,
			Config.userEnv as Record<string, string | undefined>,
		);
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

	const CWD =
		typeof Config.VSCODE_CWD === "string" && Config.VSCODE_CWD
			? Config.VSCODE_CWD
			: typeof Config.appRoot === "string" && Config.appRoot
				? Config.appRoot
				: null;

	if (CWD) {
		process.cwd = () => CWD;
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

declare const __DEV__: boolean | undefined;

// `preload-shim` diagnostic tag: fire-and-forget line into Mountain's
// dev-log file sink so `Trace=preload-shim` surfaces exactly when
// `window.vscode` is populated and with which global keys. Silent until
// Tauri is mounted - the legacy `else` branch stayed empty historically;
// emitting there would claim preload success in the Astro SSR pass where
// `window` is a Node polyfill and the shim isn't really in effect.
// Production bundles fold `__DEV__` to false and drop the IPC entirely.
const _PreloadShimLog = (Message: string): void => {
	if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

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

	(globalThis as any).__LAND_EXTHOST_NATIVE_RPC__ = true;

	if (typeof __DEV__ !== "undefined" && __DEV__) {
		_PreloadShimLog(
			`[Preload] window.vscode installed keys=${Object.keys(Globals).join(",")}`,
		);
	}

	// Dispatch ready event
	window.dispatchEvent(new Event("land-preload-ready"));
} else {
	if (typeof __DEV__ !== "undefined" && __DEV__) {
		_PreloadShimLog("[Preload] skipped non-Tauri host");
	}
}

// Export for type checking
export type {};
