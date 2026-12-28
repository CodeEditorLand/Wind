/**
 * Result of provider registration attempt
 */

export default interface Interface {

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
