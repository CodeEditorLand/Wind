/**
 * @module Preload
 * @description
 * Atomic preload script - exposes window.vscode with minimal surface area.
 * All heavy lifting moved to Effect services.
 */

import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";

// ============================================================================
// Atom: Subscription registry
// ============================================================================
//
// One record per registration, keyed by identity rather than by channel. The
// channel-keyed map this replaces lost every subscription but the last on a
// channel, and `once()` never registered at all, so `removeListener` could not
// reach it even in principle.

type Subscription = {
	Channel: string;

	Listener: (event: unknown, ...args: unknown[]) => void;

	Release: () => void;

	Disposed: boolean;
};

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

const IsTauri =
	typeof window !== "undefined" && (window as any).__TAURI__ !== undefined;

// ============================================================================
// Atom: IPC Renderer (minimal wrapper)
// ============================================================================

const ipcRenderer = {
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

	on: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => Register(channel, listener, false),

	once: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => Register(channel, listener, true),

	removeAllListeners: (channel: string) => {
		for (const Each of Subscriptions) {
			if (Each.Channel === channel) {
				Dispose(Each);
			}
		}
	},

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

	send: (channel: string, ...args: unknown[]) => {
		emit(channel, args.length === 1 ? args[0] : args);
	},
};

// ============================================================================
// Atom: MessagePort
// ============================================================================

const ipcMessagePort = {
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
				(window as any).__TAURI__?.invoke;

			if (typeof Invoke === "function") {
				const Bytes =
					Data instanceof Uint8Array
						? Array.from(Data)
						: Array.from(new Uint8Array(Data));

				Invoke("MountainIPCInvoke", {
					method: "cocoon:extensionHostMessage",
					params: [{ data: Bytes, responseChannel }],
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

						const Text = new TextDecoder().decode(
							Bytes.slice(0, 500),
						);

						_PreloadShimLog(
							`[Extension Host] Init data received: ${Length} bytes, preview: ${Text.slice(0, 200)}`,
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

					const Preview = new TextDecoder().decode(
						Bytes.slice(0, 200),
					);

					_PreloadShimLog(
						`[Extension Host] RPC #${MessageCount}: ${Length} bytes, preview: ${Preview.slice(0, 150)}`,
					);
				} catch {}
			}

			if (Length > 0) {
				ForwardToMountain(
					Data instanceof Uint8Array ? Data : new Uint8Array(Data),
				);
			}
		};

		// Listen for Cocoon → workbench messages via Tauri events
		const TauriListen = (window as any).__TAURI__?.event?.listen;

		if (typeof TauriListen === "function") {
			TauriListen(
				"cocoon:extensionHostReply",

				(Event: { payload: { data: number[] } }) => {
					if (Event?.payload?.data) {
						port1.postMessage(new Uint8Array(Event.payload.data));
					}
				},
			).catch(() => {});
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

const webFrame = {
	setZoomLevel: (level: number) => {
		// Tauri doesn't have direct webFrame control, use CSS transform
		document.documentElement.style.setProperty(
			"--zoom-level",

			String(level),
		);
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

const DetectPlatform = (): string => {
	const Raw = (navigator.platform || "").toLowerCase();

	if (Raw.includes("win")) return "win32";

	if (Raw.includes("mac")) return "darwin";

	if (Raw.includes("linux")) return "linux";

	return "unknown";
};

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

	on: (_type: string, _callback: (error: Error) => void) => {
		// No-op in browser context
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

const context = {
	configuration: async () => {
		if (CachedConfiguration) return CachedConfiguration;

		try {
			const Config = await tauriInvoke(
				"mountain_get_workbench_configuration",
			);

			CachedConfiguration = Config;

			AdoptConfiguration(Config);

			return Config;
		} catch (error) {
			throw error;
		}
	},

	resolveConfiguration: async () => {
		return context.configuration();
	},
};

// ============================================================================
// Atom: WebUtils
// ============================================================================

const webUtils = {
	getPathForFile: (file: File): string => {
		// Tauri doesn't expose full paths for security
		// Return a pseudo-path for compatibility
		return `file://${file.name}`;
	},
};

// ============================================================================
// Atom: Globals Assembly
// ============================================================================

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
