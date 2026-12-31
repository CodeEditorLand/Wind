/**
 * Current workbench initialization state
 */

enum StateWorkbenchState {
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

export default StateWorkbenchState;
