/**
 * # Wind/Source/Workbench/index.ts: barrel re-exporting the Wind browser workbench integration
 *
 * @module Workbench
 * @category Service
 *
 * ## Contract
 *
 * - Re-exports `default` and `WorkbenchIntegration` from `Implementation/WorkbenchIntegrationImplementation.js` and the `WorkbenchIntegrationService` type from `Interface/WorkbenchIntegrationService.js`.
 * - Re-exports the workbench types and `WorkbenchIntegrationErrorCode` from `Type/WorkbenchIntegrationType.js`.
 *
 * ## Limits
 *
 * - Barrel only: owns no definitions; the implementation owns behaviour and errors.
 */

// ============================================================================
// Service
// ============================================================================

export { default } from "./Implementation/WorkbenchIntegrationImplementation.js";

export { default as WorkbenchIntegration } from "./Implementation/WorkbenchIntegrationImplementation.js";

// ============================================================================
// Interface
// ============================================================================

export type { default as WorkbenchIntegrationService } from "./Interface/WorkbenchIntegrationService.js";

// ============================================================================
// Types
// ============================================================================

export type {
	ProviderRegistrationResult,
	WorkbenchDiagnostics,
	WorkbenchInitState,
	WorkbenchIntegrationConfiguration,
	WorkbenchIntegrationError,
	WorkbenchState,
	WorkspaceContext,
} from "./Type/WorkbenchIntegrationType.js";

export { WorkbenchIntegrationErrorCode } from "./Type/WorkbenchIntegrationType.js";
