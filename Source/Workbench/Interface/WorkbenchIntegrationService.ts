/**
 * # Wind/Source/Workbench/Interface/WorkbenchIntegrationService.ts: contract for integrating Mountain's file system provider with the browser workbench.
 *
 * @module Workbench/Interface/WorkbenchIntegrationService
 *
 * @see {@link Workbench/Implementation/WorkbenchIntegrationImplementation} Default implementation
 * @category Interface
 *
 * ## Contract
 *
 * - `initialize(config)`, `registerProvider(scheme)`, `configureWorkSpace(context)`, `waitForWorkbench(timeout)` and `reset()` are the mutating operations; `getState()`, `getDiagnostics()` and `isWorkbenchReady()` report state.
 * - `onStateChange(listener)` returns an `IDisposable` that removes the listener.
 * - Failures throw `WorkbenchIntegrationError` carrying a `WorkbenchIntegrationErrorCode`.
 *
 * ## Limits
 *
 * - Interface only; when the workbench does not expose `IFileService` through `__CEL_SERVICES__`, registration only reaches the `window` globals.
 */

import type { IDisposable } from "../../FileSystem/Type/FileSystemType.js";
import type {
	ProviderRegistrationResult,
	WorkbenchDiagnostics,
	WorkbenchInitState,
	WorkbenchIntegrationConfiguration,
	WorkspaceContext,
} from "../Type/WorkbenchIntegrationType.js";

// ============================================================================
// Service Interface
// ============================================================================

/**
 * Service interface for VSCode workbench integration.
 * Manages the lifecycle of integrating Mountain's file system provider with VSCode.
 */
export default interface Interface {
	/**
	 * Initialize workbench integration.
	 * Waits for the workbench to be ready, optionally marks default providers
	 * overridden, registers the Mountain file system provider and configures
	 * the workspace from `config.workspaceRootURI`.
	 * @param config - Integration configuration
	 * @returns Promise that resolves when integration is initialized
	 * @throws WorkbenchIntegrationError
	 */
	readonly initialize: (
		config: WorkbenchIntegrationConfiguration,
	) => Promise<void>;

	/**
	 * Get current workbench initialization state.
	 * @returns Current state
	 */
	readonly getState: () => WorkbenchInitState;

	/**
	 * Subscribe to workbench state changes.
	 * @param listener - Callback invoked with each new state
	 * @returns Disposable that removes the listener
	 */
	readonly onStateChange: (
		listener: (state: WorkbenchInitState) => void,
	) => IDisposable;

	/**
	 * Install the Mountain file system provider wrapper for `scheme` and return
	 * its registration result.
	 * @param scheme - File scheme to register (e.g., "file")
	 * @returns Registration result
	 * @throws WorkbenchIntegrationError
	 */
	readonly registerProvider: (scheme: string) => ProviderRegistrationResult;

	/**
	 * Override VSCode's default file system providers with the Mountain
	 * provider: removes the default `file` provider from the exposed workbench
	 * `IFileService` (when available) and records the override for diagnostics.
	 * @throws WorkbenchIntegrationError
	 */
	readonly unregisterDefaultProviders: () => void;

	/**
	 * Configure the workspace for the VSCode workbench.
	 * Stores the workspace root, folders, and context.
	 * @param workspaceContext - Workspace configuration
	 * @throws WorkbenchIntegrationError
	 */
	readonly configureWorkSpace: (workspaceContext: WorkspaceContext) => void;

	/**
	 * Get diagnostics about the current integration state.
	 * Useful for debugging and monitoring.
	 * @returns Diagnostic information
	 */
	readonly getDiagnostics: () => WorkbenchDiagnostics;

	/**
	 * Check if the workbench is ready for integration.
	 * Returns true when `window.vscode.workspace` and `window.monaco` are available.
	 * @returns Whether the workbench is ready
	 */
	readonly isWorkbenchReady: () => boolean;

	/**
	 * Reset workbench integration state.
	 * Clears the stored provider, scheme and workspace globals and resets to the
	 * initial state without notifying state listeners.
	 * @throws WorkbenchIntegrationError
	 */
	readonly reset: () => void;

	/**
	 * Wait for the workbench to be ready.
	 * Polls for `window.vscode`, then for `window.monaco`, each up to `timeout`.
	 * @param timeout - Maximum time to wait in milliseconds
	 * @returns Promise that resolves when the workbench is ready
	 * @throws WorkbenchIntegrationError
	 */
	readonly waitForWorkbench: (timeout: number) => Promise<void>;
}
