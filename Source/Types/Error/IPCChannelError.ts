/**
 * # Wind/Source/Types/Error/IPCChannelError.ts: error thrown when an IPC channel operation fails.
 *
 * @module Types/Error/IPCChannelError
 *
 * @category Error
 *
 * ## Contract
 *
 * - `IPCChannelError(channel, cause)` is an `Error` with `_tag = "IPCChannelError"`, the failing `channel` name, the `cause`, and the message `IPC channel '<channel>' error: <cause>`.
 *
 * ## Limits
 *
 * - Formats the cause with `String()`; a cause with no useful `toString()` loses detail.
 */

/**
 * Error raised when an IPC channel operation fails.
 */
export class IPCChannelError extends Error {

	/** Discriminant tag naming this error kind. */
	readonly _tag = "IPCChannelError";

	constructor(
		/** Name of the channel whose operation failed. */
		readonly channel: string,

		/** Underlying cause reported by the channel. */
		override readonly cause: unknown,
	) {
		super(`IPC channel '${channel}' error: ${String(cause)}`);
	}
}
