/**
 * Workspace context information
 */

export default interface Interface {

	/** Root directory URI for the workspace */
	readonly rootURI: string;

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
