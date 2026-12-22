/**
 * # Wind/Source/Workbench/Type/WorkbenchIntegrationType.ts: state, configuration, result and error types for workbench integration.
 *
 * @module Workbench/Type/WorkbenchIntegrationType
 *
 * @category Type
 *
 * ## Contract
 *
 * - `WorkbenchState` enumerates the integration stages from `NotInitialized` through `IntegrationComplete` or `Failed`.
 * - `WorkbenchIntegrationConfig`, `ProviderRegistrationResult`, `WorkspaceContext`, `WorkbenchDiagnostics` and `WorkbenchInitState` describe the integration inputs and results.
 * - `WorkbenchIntegrationError` carries a `code` from `WorkbenchIntegrationErrorCode`.
 *
 * ## Limits
 *
 * - Declaration-only module; it defines no behaviour.
 */

// ============================================================================
// Workbench State
// ============================================================================

/**
 * Current workbench initialization state
 */
export enum WorkbenchState {

	/** Workbench not yet initialized */
	NotInitialized = "NotInitialized",

	/** Waiting for workbench to be ready */
	WaitingForReady = "WaitingForReady",

	/** Workbench is ready for provider registration */
	ReadyForProviderRegistration = "ReadyForProviderRegistration",

	/** Default providers unregistered */
	DefaultProvidersUnregistered = "DefaultProvidersUnregistered",

	/** Mountain provider registered */
	MountainProviderRegistered = "MountainProviderRegistered",

	/** Workspace configuration set */
	WorkSpaceConfigured = "WorkSpaceConfigured",

	/** Integration complete */
	IntegrationComplete = "IntegrationComplete",

	/** Integration failed */
	Failed = "Failed",
}

/**
 * Workbench initialization state with metadata
 */
export interface WorkbenchInitState {

	/** Current state enum value */
	readonly state: WorkbenchState;

	/** Timestamp when state was last updated */
	readonly lastUpdated: number;
}

// ============================================================================
// Workbench Configuration
// ============================================================================

/**
 * Configuration for workbench integration
 */
export interface WorkbenchIntegrationConfig {

	/** Root URI for the workspace (e.g., "land://workspace") */
	readonly workspaceRootUri: string;

	/** File scheme to use (default: "file") */
	readonly fileScheme?: string;

	/** Maximum timeout for workbench initialization (ms) */
	readonly initTimeout?: number;

	/** Maximum timeout for provider registration (ms) */
	readonly registrationTimeout?: number;

	/** Whether to enable debug logging */
	readonly debugMode?: boolean;

	/** Whether to override default VSCode providers */
	readonly overrideDefaultProviders?: boolean;
}

// ============================================================================
// Provider Registration Result
// ============================================================================

/**
 * Result of provider registration attempt
 */
export interface ProviderRegistrationResult {

	/** Whether registration was successful */
	readonly success: boolean;

	/** Name of the provider that was registered */
	readonly providerName: string;

	/** Scheme the provider was registered for (e.g., "file") */
	scheme?: string;

	/** Error if registration failed */
	error?: Error;

	/** Additional registration details */
	details?: Record<string, unknown>;
}

// ============================================================================
// Workspace Context
// ============================================================================

/**
 * Workspace context information
 */
export interface WorkspaceContext {

	/** Root directory URI for the workspace */
	readonly rootUri: string;

	/** Workspace name */
	readonly name: string;

	/** Whether this is the default workspace */
	readonly isDefault: boolean;

	/** Additional workspace folders */
	readonly folders: ReadonlyArray<{
		/** URI of the additional folder. */
		readonly uri: string;

		/** Display name of the additional folder. */
		readonly name: string;
	}>;
}

// ============================================================================
// Integration Diagnostics
// ============================================================================

/**
 * Diagnostic information about workbench integration
 */
export interface WorkbenchDiagnostics {

	/** Workbench initialization state */
	readonly state: WorkbenchInitState;

	/** Whether VSCode APIs are available */
	readonly vscodeAvailable: boolean;

	/** Whether Monaco editor is available */
	readonly monacoAvailable: boolean;

	/** Whether workbench service collection is accessible */
	readonly serviceCollectionAccessible: boolean;

	/** List of default providers that were found */
	readonly defaultProvidersFound: ReadonlyArray<string>;

	/** Provider registration result */
	registrationResult?: ProviderRegistrationResult;

	/** Workspace context if configured */
	workspaceContext?: WorkspaceContext;

	/** Any warnings or informational messages */
	readonly messages: ReadonlyArray<{
		/** Severity of the message. */
		readonly type: "info" | "warning" | "error";

		/** Message text. */
		readonly message: string;

		/** Timestamp when the message was recorded. */
		readonly timestamp: number;
	}>;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Base error type for workbench integration
 */
export class WorkbenchIntegrationError extends Error {

	constructor(
		message: string,

		/** Machine-readable code naming the failed integration step. */
		public readonly code: WorkbenchIntegrationErrorCode,
	) {
		super(message);

		this.name = "WorkbenchIntegrationError";
	}
}

/**
 * Error codes for workbench integration operations
 */
export enum WorkbenchIntegrationErrorCode {

	/** Workbench did not initialize within timeout */
	InitTimeout = "InitTimeout",

	/** Workbench services are not available */
	ServiceUnavailable = "ServiceUnavailable",

	/** Failed to unregister default providers */
	ProviderUnregisterFailed = "ProviderUnregisterFailed",

	/** Failed to register Mountain provider */
	ProviderRegistrationFailed = "ProviderRegistrationFailed",

	/** Workspace configuration failed */
	WorkSpaceConfigFailed = "WorkSpaceConfigFailed",

	/** File system provider not available */
	FileSystemProviderUnavailable = "FileSystemProviderUnavailable",

	/** Invalid workspace configuration */
	InvalidWorkSpaceConfig = "InvalidWorkSpaceConfig",

	/** Unknown error */
	Unknown = "Unknown",
}
