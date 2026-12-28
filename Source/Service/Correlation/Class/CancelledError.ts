/** The typed rejection a cancelled request produces. */

export default class Class extends Error {

	/** Correlation id of the request that was cancelled. */
	readonly CorrelationID: string;

	/** Reason the caller abandoned the request (`aborted`, `cancelled` or `timeout`). */
	readonly Reason: string;

	constructor(CorrelationID: string, Reason: string) {
		super(`IPC request ${CorrelationID} cancelled (${Reason})`);

		this.name = "CancelledError";

		this.CorrelationID = CorrelationID;

		this.Reason = Reason;
	}
}
