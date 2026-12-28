/** A handler registered on the RedirectBus */

export default interface Interface {

	/** The pattern this handler accepts */
	pattern: string;

	/** Handle the swallowed event and return a result */
	handle: (method: string, params: unknown[]) => Promise<unknown>;
}
