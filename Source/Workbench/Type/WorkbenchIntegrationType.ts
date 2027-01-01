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
 * - `WorkbenchIntegrationConfiguration`, `ProviderRegistrationResult`, `WorkspaceContext`, `WorkbenchDiagnostics` and `WorkbenchInitState` describe the integration inputs and results.
 * - `WorkbenchIntegrationError` carries a `code` from `WorkbenchIntegrationErrorCode`.
 *
 * ## Limits
 *
 * - Declaration-only module; it defines no behaviour.
 */

// ============================================================================
// Workbench State
// ============================================================================

export * from "./WorkbenchIntegrationType/State.js";

export * from "./WorkbenchIntegrationType/Configuration.js";

export * from "./WorkbenchIntegrationType/Error.js";
