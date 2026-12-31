/**
 * # Wind/Source/Workbench/Implementation/WorkbenchIntegrationImplementation.ts: builds the service that exposes Mountain's file system provider to the browser workbench.
 *
 * @module Workbench/Implementation/WorkbenchIntegrationImplementation
 *
 * @see {@link Workbench/Interface/WorkbenchIntegrationService} Service interface
 * @category Implementation
 *
 * ## Contract
 *
 * - `WorkbenchIntegration` is the single service instance built by `buildWorkbenchIntegrationService()` and is also the default export.
 * - `initialize(config)` waits for `window.vscode` and `window.monaco` within `config.initTimeout` (default 30000 ms), optionally overrides default providers, installs the provider wrapper for `config.fileScheme ?? "file"`, configures the workspace from `config.workspaceRootURI` and reaches `IntegrationComplete`.
 * - `unregisterDefaultProviders()` performs a real override when the workbench exposes `IFileService` through `__CEL_SERVICES__.File`/`FileService`: it removes the default `file` provider from `FileService.provider` (the browser workbench registers its HTML/IndexedDB provider there) and remembers it so `reset()` can restore it. Without the hook it keeps the documented globals-only fallback.
 * - `registerProvider(scheme)` wraps `FileSystemProvider.provider` in a string-URI adapter (including `watch`, forwarding `excludes`/`recursive` and returning the Mountain watcher disposable) and stores it on `window.__MOUNTAIN_FS_PROVIDER__` with `window.__MOUNTAIN_FS_SCHEME__ = scheme`. When `IFileService.registerProvider` is exposed it also registers a workbench `IFileSystemProvider` adapter (capabilities `FileReadWrite`, `stat`/`readFile`/`writeFile`/`delete`/`mkdir`/`readdir`/`rename`/`copy`/`watch`) for `scheme`, displacing any existing provider for that scheme and remembering it for `reset()`.
 * - The workbench adapter's `onDidChangeFile` subscribes to Mountain's `sky://vfs/fileChange` watcher stream (Tauri event listen via `__TAURI__.event.listen` or the `@tauri-apps/api/event` fallback) and emits workbench `IFileChange[]` through `FileSystem/Implementation/WatchRegistry.ts` (`MapWatchFileChanges`): every watch registered through the provider records its handle, root URI and `recursive`/`excludes` options; while any handle metadata exists, `{ handle, kind, path }` events are mapped to resources relative to the matching handle's watch root (dropping unknown handles, paths outside the root, excluded globs and nested paths for non-recursive watches), `rename`/`moved` events carrying an old path emit delete (2) plus create (1), and `{ handle, changes }` provider batches are filtered to the matching watch root and the registered `scheme`. Identical `resource`/`type` changes within 100 ms are coalesced per subscription so aliased/overlapping watchers do not deliver the same change twice. When no handle metadata exists at all (legacy hosts), the fallback forwards `file`-scheme path events and scheme-filtered batches as before.
 * - `configureWorkSpace(context)` stores the context on `window.__WORKSPACE_CONTEXT__`; `reset()` disposes the workbench provider registration, restores displaced default providers, removes all three globals and resets state without notifying listeners.
 * - `pollUntil` rejects with `WorkbenchIntegrationErrorCode.InitTimeout` after `timeout` ms.
 *
 * ## Limits
 *
 * - Without `__CEL_SERVICES__.File`, the workbench exposes no provider registration hook: the provider is exposed only through the `window` globals and `unregisterDefaultProviders` only records a message and a flag; `serviceCollectionAccessible` is always `false`.
 * - File changes only reach `onDidChangeFile` on a Tauri host (without `__TAURI__.event.listen` or `__TAURI_INTERNALS__` the subscription is a no-op). Correlation relies on metadata recorded when `file:watch` resolves: events arriving before that (or for watchers registered outside Wind) are forwarded by the legacy fallback while the registry is empty and dropped while other watchers have metadata. Excludes support `**`, `*` and `?` globs only, and a rename payload without an old path is emitted as a single create. `unregisterDefaultProviders` only targets the default `file` scheme.
 * - `isWorkbenchReady` requires `window.vscode.workspace` and `window.monaco`, not a service collection.
 */

import {
	ScheduleInterval,
	ScheduleTimeout,
	SystemClock,
	type Clock,
	type Timer,
} from "@codeeditorland/common/Target/Function/Clock.js";

import FileSystemProvider from "../../FileSystem/Implementation/FileSystemProviderImplementation.js";

import {
	MapWatchFileChanges,
	type WatchFileChangeBody,
} from "../../FileSystem/Implementation/WatchRegistry.js";

import type {
	IDisposable,
	IFileSystemProvider,
} from "../../FileSystem/Type/FileSystemType.js";

import URI from "../../FileSystem/Type/URI.js";

import SkyEvent from "../../IPC/SkyEvent.js";

import type WorkbenchIntegrationService from "../Interface/WorkbenchIntegrationService.js";

import {
	WorkbenchIntegrationError,
	WorkbenchIntegrationErrorCode,
	WorkbenchState,
	type ProviderRegistrationResult,
	type WorkbenchDiagnostics,
	type WorkbenchInitState,
	type WorkbenchIntegrationConfiguration,
	type WorkspaceContext,
} from "../Type/WorkbenchIntegrationType.js";

// ============================================================================
// Constants
// ============================================================================

/** Poll cadence for `pollUntil`, in milliseconds. */
// ms
const DEFAULT_POLL_INTERVAL = 100;

// `URI.parse` returns the base `URI` type of the derived declaration
// (`Source/Types/Rest/Generated/base/common/uri.d.ts`, emitted from the
// pinned VS Code `uri.ts`).
/** Parse a URI string. */
const ParseURI = (Value: string): URI => URI.parse(Value);

/** Default timeout for `initialize`, in milliseconds. */
// 30 seconds
const DEFAULT_INIT_TIMEOUT = 30000;

/** Clock that schedules polling and stamps integration state; tests may replace it. */
let IntegrationClock: Clock = SystemClock;

/** Replace the workbench integration clock; `undefined` restores `SystemClock`. */
export const SetWorkbenchIntegrationClock = (
	Clock: Clock = SystemClock,
): void => {
	IntegrationClock = Clock;
};

/**
 * Window within which an identical `resource`/`type` change is treated as a
 * duplicate watcher event (aliased handles or overlapping watch roots), in
 * milliseconds. Matches Mountain's per-handle 100 ms debounce.
 */
const DUPLICATE_EVENT_WINDOW_MS = 100;

// ============================================================================
// Types for VSCode API (Browser Workbench)
// ============================================================================

/**
 * VSCode workspace API interface (simplified for browser workbench)
 */
interface VSCodeWorkspace {
	/**
	 * Get the workspace root folder
	 */
	readonly rootPath?: string;

	/**
	 * Get the workspace folders
	 */
	readonly workspaceFolders?: readonly VSCodeWorkSpaceFolder[];
}

/**
 * VSCode workspace folder interface
 */
interface VSCodeWorkSpaceFolder {
	/** URI of the workspace folder */
	readonly uri: string;

	/** Name of the workspace folder */
	readonly name: string;

	/** Index of the workspace folder */
	readonly index: number;
}

/**
 * VSCode file system provider API (if accessible)
 */
interface VSCodeFileSystemProvider {
	/**
	 * Read file contents
	 */
	readonly readFile: (uri: string) => Promise<Uint8Array>;

	/**
	 * Write file contents
	 */
	readonly writeFile: (
		uri: string,

		content: Uint8Array,

		options?: { create?: boolean; overwrite?: boolean },
	) => Promise<void>;

	/**
	 * Delete a file or directory
	 */
	readonly delete: (uri: string) => Promise<void>;

	/**
	 * Copy a file or directory
	 */
	readonly copy: (source: string, destination: string) => Promise<void>;

	/**
	 * Move a file or directory
	 */
	readonly move: (source: string, destination: string) => Promise<void>;

	/**
	 * List directory contents
	 */
	readonly readdir: (uri: string) => Promise<[string, number][]>;

	/**
	 * Create a directory
	 */
	readonly mkdir: (
		uri: string,

		options?: { recursive?: boolean },
	) => Promise<void>;

	/**
	 * Remove a directory
	 */
	readonly rmdir: (uri: string) => Promise<void>;

	/**
	 * Get file/directory statistics
	 */
	readonly stat: (uri: string) => Promise<{
		type: number;

		size: number;

		ctime: number;

		mtime: number;

		permissions?: number;
	}>;

	/**
	 * Watch a file or directory for changes (VS Code `FileSystemProvider.watch`
	 * contract: `excludes` and `recursive` are forwarded to Mountain).
	 */
	readonly watch?: (
		uri: string,

		options?: { excludes?: string[]; recursive?: boolean },
	) => IDisposable;
}

/**
 * VSCode API interface (window.vscode)
 */
interface VSCodeAPI {
	/** Workspace API */
	readonly workspace?: VSCodeWorkspace;

	/** IPC renderer (from Wind preload) */
	readonly ipcRenderer?: {
		readonly invoke: (
			channel: string,
			...args: unknown[]
		) => Promise<unknown>;
	};

	/** Process information (from Wind preload) */
	readonly process?: {
		readonly platform: string;

		readonly arch: string;

		readonly type: string;
	};
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a workbench integration error with code
 */
const toWorkbenchError = (
	error: unknown,

	code: WorkbenchIntegrationErrorCode,
): WorkbenchIntegrationError => {
	if (error instanceof WorkbenchIntegrationError) {
		return error;
	}

	if (error instanceof Error) {
		return new WorkbenchIntegrationError(error.message, code);
	}

	return new WorkbenchIntegrationError(
		String(error),

		WorkbenchIntegrationErrorCode.Unknown,
	);
};

/**
 * Check if VSCode API is available
 */
const isVSCodeAvailable = (): boolean => {
	return (
		typeof window !== "undefined" &&
		typeof (window as unknown as { vscode?: VSCodeAPI }).vscode !==
			"undefined"
	);
};

/**
 * Check if Monaco editor is available
 */
const isMonacoAvailable = (): boolean => {
	return (
		typeof window !== "undefined" &&
		typeof (window as unknown as { monaco?: unknown }).monaco !==
			"undefined"
	);
};

/**
 * Get VSCode API
 */
const getVSCodeAPI = (): VSCodeAPI | undefined => {
	if (typeof window === "undefined") {
		return undefined;
	}

	return (window as { vscode?: VSCodeAPI }).vscode;
};

/**
 * Minimal workbench `IFileService` surface used to override file system
 * providers. The workbench's `FileService` (`vs/platform/files/common/fileService.js`)
 * exposes `registerProvider(scheme, provider)`, `getProvider(scheme)` and the
 * public `provider: Map<string, IFileSystemProvider>`; there is no
 * `unregisterProvider`, so overriding a default removes it from that map.
 */
interface WorkbenchFileServiceLike {
	readonly provider?: Map<string, unknown>;

	readonly registerProvider?: (
		scheme: string,

		provider: unknown,
	) => IDisposable;

	readonly getProvider?: (scheme: string) => unknown;
}

/** Reads the workbench `IFileService` from the exposed `__CEL_SERVICES__` bag. */
const getWorkbenchFileService = (): WorkbenchFileServiceLike | undefined => {
	try {
		const Global = globalThis as {
			__CEL_SERVICES__?: Record<string, unknown>;
		};

		const Services =
			Global.__CEL_SERVICES__ ??
			(typeof window !== "undefined"
				? (
						window as unknown as {
							__CEL_SERVICES__?: Record<string, unknown>;
						}
					).__CEL_SERVICES__
				: undefined);

		const FileService = (Services?.["File"] ??
			Services?.["FileService"]) as WorkbenchFileServiceLike | undefined;

		if (
			FileService &&
			(typeof FileService.registerProvider === "function" ||
				FileService.provider instanceof Map ||
				typeof FileService.getProvider === "function")
		) {
			return FileService;
		}
	} catch {
		/* service bag not readable */
	}

	return undefined;
};

/** Reads the provider currently registered for `scheme` in the workbench. */
const getRegisteredProvider = (
	FileService: WorkbenchFileServiceLike,

	scheme: string,
): unknown => {
	try {
		if (typeof FileService.getProvider === "function") {
			return FileService.getProvider(scheme);
		}

		return FileService.provider?.get(scheme);
	} catch {
		return undefined;
	}
};

/**
 * Removes the workbench's provider registration for `scheme` from the public
 * `provider` map and returns it (so `reset()` can put it back). Returns
 * `undefined` when no provider was registered or the map is not exposed.
 */
const takeRegisteredProvider = (
	FileService: WorkbenchFileServiceLike,

	scheme: string,
): unknown => {
	const Existing = getRegisteredProvider(FileService, scheme);

	if (Existing === undefined) return undefined;

	try {
		if (FileService.provider instanceof Map) {
			FileService.provider.delete(scheme);

			return Existing;
		}
	} catch {
		/* provider map not writable */
	}

	return undefined;
};

/** One upstream workbench `IFileChange` boundary row emitted by the Mountain-backed provider (external wire shape preserved verbatim). */
type WorkbenchFileChange = {
	readonly resource: WatchFileChangeBody["resource"];

	readonly type: number;
};

/**
 * Subscribe to Mountain's `sky://vfs/fileChange` stream for `Scheme`.
 * Returns a no-op disposable outside a Tauri host.
 */
const SubscribeFileChanges = (
	Scheme: string,

	Listener: (Changes: readonly WorkbenchFileChange[]) => void,
): IDisposable => {
	let Disposed = false;

	let Unlisten: (() => void) | undefined;

	/**
	 * Recently delivered `type|resource` keys. Mountain fans one physical
	 * event out to every aliased handle and overlapping watch roots can both
	 * report it; coalescing identical changes within the debounce window
	 * keeps the workbench from applying the same change twice.
	 */
	const Recent = new Map<string, number>();

	const Deliver = (Payload: unknown): void => {
		if (Disposed) return;

		try {
			const Changes = MapWatchFileChanges(Payload, Scheme);

			if (Changes.length === 0) return;

			const Now = IntegrationClock.Uptime();

			const Fresh: WorkbenchFileChange[] = [];

			for (const Change of Changes) {
				const Key = `${Change.Body.type}|${Change.Body.resource.toString()}`;

				const Last = Recent.get(Key);

				if (
					Last !== undefined &&
					Now >= Last &&
					Now - Last < DUPLICATE_EVENT_WINDOW_MS
				) {
					continue;
				}

				Recent.set(Key, Now);

				Fresh.push({
					resource: Change.Body.resource,

					type: Change.Body.type,
				});
			}

			if (Recent.size > 512) {
				for (const [Key, At] of Recent) {
					if (Now < At || Now - At >= DUPLICATE_EVENT_WINDOW_MS) {
						Recent.delete(Key);
					}
				}
			}

			if (Fresh.length > 0) Listener(Fresh);
		} catch {
			/* malformed events must not break the workbench listener */
		}
	};

	const Attach = (
		Listen: (
			Event: string,

			Handler: (Event: { payload?: unknown }) => void,
		) => unknown,
	): void => {
		try {
			Promise.resolve(
				Listen(SkyEvent.VFSFileChange, (Event) =>
					Deliver(Event?.payload ?? Event),
				),
			)
				.then((Stop) => {
					if (typeof Stop === "function") {
						if (Disposed) (Stop as () => void)();
						else Unlisten = Stop as () => void;
					}
				})
				.catch(() => {});
		} catch {
			/* host event API rejected the subscription */
		}
	};

	const Global = globalThis as any;

	const WindowTauri =
		typeof window !== "undefined" ? (window as any).__TAURI__ : undefined;

	const WindowInternals =
		typeof window !== "undefined"
			? (window as any).__TAURI_INTERNALS__
			: undefined;

	const TauriListen =
		Global.__TAURI__?.event?.listen ?? WindowTauri?.event?.listen;

	if (typeof TauriListen === "function") {
		Attach(TauriListen as any);
	} else if (
		Global.__TAURI_INTERNALS__ !== undefined ||
		WindowInternals !== undefined
	) {
		// Tauri v2 may expose only `__TAURI_INTERNALS__`; mirror TauriChannel's
		// dynamic import fallback.
		void import("@tauri-apps/api/event")
			.then(({ listen }) => {
				if (!Disposed) Attach(listen as any);
			})
			.catch(() => {});
	}

	return {
		dispose: () => {
			Disposed = true;

			try {
				Unlisten?.();
			} catch {
				/* already unlistened */
			}

			Unlisten = undefined;
		},
	};
};

/**
 * Adapts Wind's URI-object `IFileSystemProvider` to the workbench
 * `IFileSystemProvider` contract (`capabilities`, `onDidChangeFile`, `stat`
 * returning `IStat`, `readFile` returning bytes, `writeFile` receiving a
 * `VSBuffer`, `readdir` returning `[name, FileType][]`). Capabilities are
 * `FileReadWrite` (2); no read-stream/open-handle capabilities are advertised,
 * so `FileService` uses the buffered read/write paths.
 */
const createWorkbenchFileSystemProvider = (
	provider: IFileSystemProvider,

	Scheme: string,
): Record<string, unknown> => {
	const URIText = (Resource: unknown): string =>
		typeof Resource === "string"
			? Resource
			: ((Resource as { toString?: () => string })?.toString?.() ??
				String(Resource ?? ""));

	const ToURI = (Resource: unknown): URI => ParseURI(URIText(Resource));

	const ToBytes = (Content: unknown): Uint8Array => {
		if (Content instanceof Uint8Array) return Content;

		const BufferValue = (Content as { buffer?: unknown } | undefined)
			?.buffer;

		if (BufferValue instanceof Uint8Array) return BufferValue;

		if (BufferValue instanceof ArrayBuffer) {
			return new Uint8Array(BufferValue);
		}

		if (Content instanceof ArrayBuffer) return new Uint8Array(Content);

		if (Array.isArray(Content)) return Uint8Array.from(Content as number[]);

		return new Uint8Array(0);
	};

	return {
		// `FileSystemProviderCapabilities.FileReadWrite`
		capabilities: 2,

		copy: async (Source: unknown, Target: unknown): Promise<void> => {
			await provider.copy(ToURI(Source), ToURI(Target));
		},

		delete: async (Resource: unknown): Promise<void> => {
			await provider.delete(ToURI(Resource));
		},

		mkdir: async (Resource: unknown): Promise<void> => {
			await provider.mkdir(ToURI(Resource), { recursive: true });
		},

		// Forward Mountain's `sky://vfs/fileChange` watcher stream as workbench
		// `IFileChange[]`, correlated to the watch roots recorded by `watch`;
		// `watch` still registers the Mountain watcher.
		onDidChangeFile: (Listener: (Changes: readonly unknown[]) => void) =>
			SubscribeFileChanges(
				Scheme,

				Listener as (Changes: readonly WorkbenchFileChange[]) => void,
			),

		readFile: async (Resource: unknown): Promise<Uint8Array> =>
			ToBytes(await provider.readFile(ToURI(Resource))),

		readdir: async (Resource: unknown) => provider.readdir(ToURI(Resource)),

		rename: async (Resource: unknown, Target: unknown): Promise<void> => {
			await provider.rename(ToURI(Resource), ToURI(Target));
		},

		stat: async (Resource: unknown) => provider.stat(ToURI(Resource)),

		watch: (
			Resource: unknown,

			Options?: { excludes?: string[]; recursive?: boolean },
		) =>
			provider.watch?.(ToURI(Resource), {
				excludes: Options?.excludes ?? [],

				recursive: Options?.recursive ?? true,
			}) ?? { dispose: () => {} },

		writeFile: async (
			Resource: unknown,

			Content: unknown,

			Options?: { create?: boolean; overwrite?: boolean },
		): Promise<void> => {
			await provider.writeFile(ToURI(Resource), ToBytes(Content), {
				create: Options?.create ?? true,

				overwrite: Options?.overwrite ?? true,
			});
		},
	};
};

/**
 * Poll until a condition is met.
 * Checks immediately, then every `interval` ms through the shared
 * `ScheduleInterval`; the poll interval and timeout are scheduled on the
 * injected `IntegrationClock` and cancelled as soon as either branch settles.
 * @param condition - Predicate to poll
 * @param timeout - Hard timeout in milliseconds
 * @param interval - Poll cadence in milliseconds
 * @throws WorkbenchIntegrationError with code `InitTimeout` on expiry
 */
const pollUntil = (
	condition: () => boolean,

	timeout: number,

	interval: number = DEFAULT_POLL_INTERVAL,
): Promise<void> => {
	if (condition()) return Promise.resolve();

	return new Promise<void>((Resolve, Reject) => {
		let Settled = false;

		let PollTimer: Timer | undefined;

		let ExpiryTimer: Timer | undefined;

		const Settle = (Action: () => void): void => {
			if (Settled) return;

			Settled = true;

			PollTimer?.Cancel();

			ExpiryTimer?.Cancel();

			Action();
		};

		PollTimer = ScheduleInterval(
			IntegrationClock,

			() => {
				if (condition()) Settle(() => Resolve());
			},

			interval,
		);

		ExpiryTimer = ScheduleTimeout(
			IntegrationClock,

			() => {
				Settle(() =>
					Reject(
						new WorkbenchIntegrationError(
							`Timeout after ${timeout}ms waiting for condition to be met`,

							WorkbenchIntegrationErrorCode.InitTimeout,
						),
					),
				);
			},

			timeout,
		);
	});
};

// ============================================================================
// Service Implementation
// ============================================================================

/**
 * Build the WorkbenchIntegration service. State lives in module-closure
 * `let`s; state-change observation uses a listener `Set` instead of a
 * queue-backed stream.
 */
const buildWorkbenchIntegrationService = (): WorkbenchIntegrationService => {
	let currentState: WorkbenchInitState = {
		lastUpdated: IntegrationClock.WallMillis(),

		state: WorkbenchState.NotInitialized,
	};

	const stateListeners = new Set<(state: WorkbenchInitState) => void>();

	let registrationResult: ProviderRegistrationResult | undefined;

	let workspaceContext: WorkspaceContext | undefined;

	let messages: ReadonlyArray<{
		type: "info" | "warning" | "error";

		message: string;

		timestamp: number;
	}> = [];

	let defaultProvidersUnregistered = false;

	/** Disposable returned by the workbench `FileService` for the Mountain provider. */
	let workbenchProviderDisposable: IDisposable | undefined;

	/** Default providers removed from the workbench `FileService`, restored by `reset()`. */
	let removedDefaultProviders: Array<{ provider: unknown; scheme: string }> =
		[];

	/** Replace the current state and notify every registered listener. */
	const updateState = (state: WorkbenchState): WorkbenchInitState => {
		const newState: WorkbenchInitState = {
			lastUpdated: IntegrationClock.WallMillis(),

			state,
		};

		currentState = newState;

		for (const listener of stateListeners) {
			listener(newState);
		}

		return newState;
	};

	/** Append one diagnostic message with the current timestamp. */
	const addMessage = (
		type: "info" | "warning" | "error",

		message: string,
	): void => {
		messages = [
			...messages,

			{ message, timestamp: IntegrationClock.WallMillis(), type },
		];
	};

	const isWorkbenchReady: WorkbenchIntegrationService["isWorkbenchReady"] =
		() => {
			const vscode = getVSCodeAPI();

			return (
				vscode !== undefined &&
				vscode.workspace !== undefined &&
				isMonacoAvailable()
			);
		};

	const waitForWorkbench: WorkbenchIntegrationService["waitForWorkbench"] =
		async (timeout) => {
			updateState(WorkbenchState.WaitingForReady);

			try {
				await pollUntil(isVSCodeAvailable, timeout);
			} catch {
				throw new WorkbenchIntegrationError(
					`VSCode API not available after ${timeout}ms`,

					WorkbenchIntegrationErrorCode.InitTimeout,
				);
			}

			try {
				await pollUntil(isMonacoAvailable, timeout);
			} catch {
				throw new WorkbenchIntegrationError(
					`Monaco editor not available after ${timeout}ms`,

					WorkbenchIntegrationErrorCode.InitTimeout,
				);
			}

			updateState(WorkbenchState.ReadyForProviderRegistration);
		};

	const unregisterDefaultProviders: WorkbenchIntegrationService["unregisterDefaultProviders"] =
		() => {
			// Real override when the workbench exposes `IFileService` through
			// `__CEL_SERVICES__.File`: the browser workbench registers its
			// default `file` provider (HTMLFileSystemProvider/IndexedDB in
			// `web.main.js`) in `FileService.provider`. `FileService` has no
			// `unregisterProvider`, so remove that entry from the public map and
			// remember it for `reset()`; `registerProvider(scheme)` then
			// registers the Mountain adapter on the same service.
			const FileService = getWorkbenchFileService();

			let Removed = 0;

			if (FileService) {
				for (const Scheme of ["file"]) {
					const Existing = takeRegisteredProvider(
						FileService,

						Scheme,
					);

					if (Existing !== undefined) {
						removedDefaultProviders.push({
							provider: Existing,

							scheme: Scheme,
						});

						Removed += 1;
					}
				}
			}

			if (Removed > 0) {
				addMessage(
					"info",

					`Unregistered ${Removed} default workbench file provider(s) for scheme: file`,
				);
			} else if (FileService) {
				addMessage(
					"info",

					"No default workbench file provider registered for scheme: file",
				);
			} else {
				// No exposed IFileService: keep the documented globals fallback.
				addMessage(
					"info",

					"Default providers will be overridden by Mountain provider",
				);
			}

			defaultProvidersUnregistered = true;

			updateState(WorkbenchState.DefaultProvidersUnregistered);
		};

	const registerProvider: WorkbenchIntegrationService["registerProvider"] = (
		scheme,
	) => {
		const provider = FileSystemProvider.provider;

		// Create a VSCode-compatible file system provider wrapper
		// Note: VSCode passes string URIs, but our provider expects URI objects
		// We'll convert strings to URI objects when calling the provider
		const vscodeProvider: VSCodeFileSystemProvider = {
			copy: (sourceStr: string, destinationStr: string) =>
				provider.copy(
					ParseURI(sourceStr),

					ParseURI(destinationStr),
				),

			delete: (uriStr: string) => provider.delete(ParseURI(uriStr)),

			mkdir: (uriStr: string, options) =>
				provider.mkdir(ParseURI(uriStr), {
					recursive: options?.recursive ?? false,
				}),

			move: (sourceStr: string, destinationStr: string) =>
				provider.move(
					ParseURI(sourceStr),

					ParseURI(destinationStr),
				),

			readFile: (uriStr: string) => provider.readFile(ParseURI(uriStr)),

			readdir: (uriStr: string) => provider.readdir(ParseURI(uriStr)),

			rmdir: (uriStr: string) => provider.rmdir(ParseURI(uriStr)),

			stat: (uriStr: string) => provider.stat(ParseURI(uriStr)),

			watch: (uriStr: string, options) =>
				provider.watch?.(ParseURI(uriStr), {
					excludes: options?.excludes ?? [],

					recursive: options?.recursive ?? true,
				}) ?? { dispose: () => {} },

			writeFile: (uriStr: string, content: Uint8Array, options) =>
				provider.writeFile(
					ParseURI(uriStr),

					content,

					options
						? {
								create: options.create ?? true,
								overwrite: options.overwrite ?? true,
							}
						: undefined,
				),
		};

		// Legacy fallback: expose the string-URI adapter through the window
		// globals for hosts that do not expose `IFileService`. When the
		// workbench bag is available, the same Mountain provider is also
		// registered with `IFileService.registerProvider` below.

		if (!getVSCodeAPI()) {
			throw new WorkbenchIntegrationError(
				"VSCode API not available for provider registration",

				WorkbenchIntegrationErrorCode.ServiceUnavailable,
			);
		}

		// Store the provider globally for VSCode to use
		// Workbench will call this provider for file operations
		const globalWindow = window as unknown as Record<string, unknown>;

		globalWindow["__MOUNTAIN_FS_PROVIDER__"] = vscodeProvider;

		globalWindow["__MOUNTAIN_FS_SCHEME__"] = scheme;

		// Register the same Mountain-backed provider with the workbench's
		// `IFileService` when it is exposed, so the workbench actually routes
		// `file:` operations through Mountain (not just the globals above).
		let WorkbenchRegistered = false;

		const FileService = getWorkbenchFileService();

		if (typeof FileService?.registerProvider === "function") {
			let Replaced: unknown;

			try {
				// `FileService.registerProvider` throws when the scheme is
				// already registered; take over the existing entry (default or
				// previous registration) and remember it for `reset()`.
				Replaced = takeRegisteredProvider(FileService, scheme);

				if (Replaced !== undefined) {
					removedDefaultProviders.push({
						provider: Replaced,

						scheme,
					});
				}

				const Disposable = FileService.registerProvider(
					scheme,

					createWorkbenchFileSystemProvider(provider, scheme),
				);

				if (Disposable && typeof Disposable.dispose === "function") {
					workbenchProviderDisposable = Disposable;
				}

				WorkbenchRegistered = true;
			} catch (Cause) {
				// Restore the provider we displaced so a failed registration
				// does not leave the scheme without a provider.
				if (Replaced !== undefined) {
					try {
						FileService.registerProvider(scheme, Replaced);

						const Index = removedDefaultProviders.findIndex(
							(Entry) =>
								Entry.scheme === scheme &&
								Entry.provider === Replaced,
						);

						if (Index >= 0)
							removedDefaultProviders.splice(Index, 1);
					} catch {
						/* default cannot be restored; reported below */
					}
				}

				addMessage(
					"warning",

					`Workbench IFileService.registerProvider failed for scheme ${scheme}: ${
						Cause instanceof Error ? Cause.message : String(Cause)
					}`,
				);
			}
		}

		const result: ProviderRegistrationResult = {
			details: {
				method: WorkbenchRegistered
					? "IFileService.registerProvider + globals"
					: "API override (Option A)",

				timestamp: IntegrationClock.WallMillis(),
			},

			providerName: "MountainFileSystemProvider",

			scheme,

			success: true,
		};

		registrationResult = result;

		updateState(WorkbenchState.MountainProviderRegistered);

		addMessage(
			"info",

			`Mountain provider registered for scheme: ${scheme}`,
		);

		return result;
	};

	const configureWorkSpace: WorkbenchIntegrationService["configureWorkSpace"] =
		(workspaceContextValue) => {
			if (!getVSCodeAPI()) {
				throw new WorkbenchIntegrationError(
					"VSCode API not available for workspace configuration",

					WorkbenchIntegrationErrorCode.ServiceUnavailable,
				);
			}

			// Store workspace context globally
			const globalWindow = window as unknown as Record<string, unknown>;

			globalWindow["__WORKSPACE_CONTEXT__"] = workspaceContextValue;

			workspaceContext = workspaceContextValue;

			updateState(WorkbenchState.WorkSpaceConfigured);

			addMessage(
				"info",

				`Workspace configured: ${workspaceContextValue.name}`,
			);
		};

	const initialize: WorkbenchIntegrationService["initialize"] = async (
		config: WorkbenchIntegrationConfiguration,
	) => {
		updateState(WorkbenchState.NotInitialized);

		// Wait for workbench to be ready
		await waitForWorkbench(config.initTimeout ?? DEFAULT_INIT_TIMEOUT);

		// Unregister default providers if requested
		if (config.overrideDefaultProviders ?? false) {
			unregisterDefaultProviders();
		}

		// Register Mountain provider
		const scheme = config.fileScheme ?? "file";

		const regResult = registerProvider(scheme);

		if (!regResult.success) {
			throw toWorkbenchError(
				regResult.error,

				WorkbenchIntegrationErrorCode.ProviderRegistrationFailed,
			);
		}

		// Configure workspace
		configureWorkSpace({
			folders: [
				{
					name: "workspace",
					uri: config.workspaceRootURI,
				},
			],
			isDefault: true,
			name: "CodeEditorLand Workspace",
			rootURI: config.workspaceRootURI,
		});

		updateState(WorkbenchState.IntegrationComplete);

		addMessage("info", "Workbench integration complete");
	};

	const getState: WorkbenchIntegrationService["getState"] = () =>
		currentState;

	const onStateChange: WorkbenchIntegrationService["onStateChange"] = (
		listener,
	): IDisposable => {
		stateListeners.add(listener);

		return {
			dispose: () => {
				stateListeners.delete(listener);
			},
		};
	};

	const getDiagnostics: WorkbenchIntegrationService["getDiagnostics"] =
		() => {
			return {
				state: currentState,

				vscodeAvailable: isVSCodeAvailable(),

				monacoAvailable: isMonacoAvailable(),

				serviceCollectionAccessible: false, // Browser workbench doesn't expose this

				defaultProvidersFound: defaultProvidersUnregistered
					? ["IndexedDB (overridden)"]
					: ["IndexedDB"],
				...(registrationResult !== undefined && {
					registrationResult,
				}),
				...(workspaceContext !== undefined && { workspaceContext }),

				messages,
			} satisfies WorkbenchDiagnostics;
		};

	const reset: WorkbenchIntegrationService["reset"] = () => {
		currentState = {
			lastUpdated: IntegrationClock.WallMillis(),

			state: WorkbenchState.NotInitialized,
		};

		registrationResult = undefined;

		workspaceContext = undefined;

		messages = [];

		defaultProvidersUnregistered = false;

		// Undo the workbench IFileService registration and restore any default
		// providers that were displaced, newest-first is unnecessary because
		// each entry is a distinct scheme.
		try {
			workbenchProviderDisposable?.dispose?.();
		} catch {
			/* registration already disposed */
		}

		workbenchProviderDisposable = undefined;

		if (removedDefaultProviders.length > 0) {
			const FileService = getWorkbenchFileService();

			for (const Entry of removedDefaultProviders) {
				try {
					FileService?.registerProvider?.(
						Entry.scheme,

						Entry.provider,
					);
				} catch {
					/* default cannot be restored on this host */
				}
			}

			removedDefaultProviders = [];
		}

		// Clear global overrides
		const globalWindow = window as unknown as Record<string, unknown>;

		delete globalWindow["__MOUNTAIN_FS_PROVIDER__"];

		delete globalWindow["__MOUNTAIN_FS_SCHEME__"];

		delete globalWindow["__WORKSPACE_CONTEXT__"];
	};

	return {
		configureWorkSpace,

		getDiagnostics,

		getState,

		initialize,

		isWorkbenchReady,

		onStateChange,

		registerProvider,

		reset,

		unregisterDefaultProviders,

		waitForWorkbench,
	} satisfies WorkbenchIntegrationService;
};

/** The singleton workbench integration service. */
const WorkbenchIntegration = buildWorkbenchIntegrationService();

export default WorkbenchIntegration;