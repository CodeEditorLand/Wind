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
 * - `initialize(config)` waits for `window.vscode` and `window.monaco` within `config.initTimeout` (default 30000 ms), optionally marks default providers overridden, installs the provider wrapper for `config.fileScheme ?? "file"`, configures the workspace from `config.workspaceRootUri` and reaches `IntegrationComplete`.
 * - `registerProvider(scheme)` wraps `FileSystemProvider.provider` in a string-URI adapter (including `watch`, forwarding `excludes`/`recursive` and returning the Mountain watcher disposable) and stores it on `window.__MOUNTAIN_FS_PROVIDER__` with `window.__MOUNTAIN_FS_SCHEME__ = scheme`.
 * - `configureWorkSpace(context)` stores the context on `window.__WORKSPACE_CONTEXT__`; `reset()` removes all three globals and resets state without notifying listeners.
 * - `pollUntil` rejects with `WorkbenchIntegrationErrorCode.InitTimeout` after `timeout` ms.
 *
 * ## Limits
 *
 * - The browser workbench exposes no provider registration or service collection; the provider is exposed only through the `window` globals, and `serviceCollectionAccessible` is always `false`.
 * - `unregisterDefaultProviders` only records a message and a flag; it unregisters nothing.
 * - `isWorkbenchReady` requires `window.vscode.workspace` and `window.monaco`, not a service collection.
 */

import FileSystemProvider from "../../FileSystem/Implementation/FileSystemProviderImplementation.js";

import type { IDisposable } from "../../FileSystem/Type/FileSystemType.js";

import URI from "../../FileSystem/Type/URI.js";

import type WorkbenchIntegrationService from "../Interface/WorkbenchIntegrationService.js";

import {
	WorkbenchIntegrationError,
	WorkbenchIntegrationErrorCode,
	WorkbenchState,
	type ProviderRegistrationResult,
	type WorkbenchDiagnostics,
	type WorkbenchInitState,
	type WorkbenchIntegrationConfig,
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
 * Poll until a condition is met.
 * Checks immediately, then every `interval` ms via `setInterval`; the
 * pending interval and timeout are released through an `AbortController`
 * as soon as either branch of the race settles.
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
	const controller = new AbortController();

	const pollLoop = new Promise<void>((resolve) => {
		if (condition()) {
			resolve();

			return;
		}

		const handle = setInterval(() => {
			if (condition()) {
				clearInterval(handle);

				resolve();
			}
		}, interval);

		controller.signal.addEventListener(
			"abort",

			() => {
				clearInterval(handle);
			},

			{ once: true },
		);
	});

	const expiry = new Promise<never>((_resolve, reject) => {
		const handle = setTimeout(() => {
			reject(
				new WorkbenchIntegrationError(
					`Timeout after ${timeout}ms waiting for condition to be met`,

					WorkbenchIntegrationErrorCode.InitTimeout,
				),
			);
		}, timeout);

		controller.signal.addEventListener(
			"abort",

			() => {
				clearTimeout(handle);
			},

			{ once: true },
		);
	});

	return Promise.race([pollLoop, expiry]).finally(() => {
		controller.abort();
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
		lastUpdated: Date.now(),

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

	/** Replace the current state and notify every registered listener. */
	const updateState = (state: WorkbenchState): WorkbenchInitState => {
		const newState: WorkbenchInitState = {
			lastUpdated: Date.now(),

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
		messages = [...messages, { message, timestamp: Date.now(), type }];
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
			// Note: In browser workbench, we can't directly unregister providers
			// Instead, we'll override the workspace API routes them to Mountain
			// This is logged for diagnostic purposes
			addMessage(
				"info",

				"Default providers will be overridden by Mountain provider",
			);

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
								overwrite: options.overwrite ?? false,
							}
						: undefined,
				),
		};

		// Override VSCode's file operations by intercepting calls
		// Since browser workbench doesn't provide direct access to file service registration,
		// we override the global window object's file-related methods
		// This is Option A from the integration approach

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

		const result: ProviderRegistrationResult = {
			details: {
				method: "API override (Option A)",

				timestamp: Date.now(),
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
		config: WorkbenchIntegrationConfig,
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
					uri: config.workspaceRootUri,
				},
			],
			isDefault: true,
			name: "CodeEditorLand Workspace",
			rootUri: config.workspaceRootUri,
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
			lastUpdated: Date.now(),

			state: WorkbenchState.NotInitialized,
		};

		registrationResult = undefined;

		workspaceContext = undefined;

		messages = [];

		defaultProvidersUnregistered = false;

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
