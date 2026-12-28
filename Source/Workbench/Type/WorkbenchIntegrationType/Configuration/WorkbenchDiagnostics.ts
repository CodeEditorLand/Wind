/**
 * Diagnostic information about workbench integration
 */

import type ProviderRegistrationResult from "./ProviderRegistrationResult.js";

import type WorkbenchInitState from "../State/WorkbenchInitState.js";

import type WorkspaceContext from "./WorkspaceContext.js";

export default interface Interface {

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
