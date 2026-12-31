/**
 * Error codes for workbench integration operations
 */

enum ErrorWorkbenchIntegrationErrorCode {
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

export default ErrorWorkbenchIntegrationErrorCode;
