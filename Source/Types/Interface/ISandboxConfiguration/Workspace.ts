/**
 * Descriptor for the workspace folder the host opened.
 */

export default interface Interface {

	/** Stable identifier of the workspace. */
	id: string;

	/** URI of the workspace root. */
	uri: string;

	/** Display name of the workspace. */
	name: string;
}
