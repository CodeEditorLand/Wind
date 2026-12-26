/** A per-call RPC deadline elapsed with no reply from the peer. */

export default class Class extends Error {

	/** Method name of the timed-out request. */
	readonly Method: string;

	/** Request id of the timed-out call. */
	readonly ID: number;

	/** Effective deadline that elapsed, in milliseconds. */
	readonly TimeoutMs: number;

	constructor(Method: string, ID: number, TimeoutMs: number) {
		super(
			`MistWS: RPC '${Method}' (id ${ID}) timed out after ${TimeoutMs}ms`,
		);

		this.name = "MistTimeoutError";

		this.Method = Method;

		this.ID = ID;

		this.TimeoutMs = TimeoutMs;
	}
}
