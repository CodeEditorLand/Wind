/** Options for one transport request. */

export default interface Interface {

	readonly Signal?: AbortSignal;

	readonly TimeoutMs?: number;
}
