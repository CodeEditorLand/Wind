/**
 * Configuration for workbench integration
 */

export default interface Interface {

	/** Root URI for the workspace (e.g., "land://workspace") */
	readonly workspaceRootURI: string;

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
