/**
 * # Wind/Source/Types/Type/IPCMessage.ts: channel-and-arguments envelope carried over IPC.
 *
 * @module Types/Type/IPCMessage
 *
 * @see {@link Types/Interface/IPCRenderer} Related IPC renderer interface
 * @category Type
 *
 * ## Contract
 *
 * - `IPCMessage` pairs the target `channel` with a readonly `args` list.
 *
 * ## Limits
 *
 * - Type only; it defines no serialisation or validation.
 */

/**
 * Message envelope sent through the IPC channel.
 */
export default interface Interface {

	/** Channel the message is addressed to. */
	readonly channel: string;

	/** Positional arguments carried by the message. */
	readonly args: ReadonlyArray<unknown>;
}
