/** Minimal `navigator.serviceWorker` shape the registration needs. */

export default interface Interface {

	register(
		ScriptURL: string,

		Options?: { scope?: string },
	): Promise<unknown>;
}
