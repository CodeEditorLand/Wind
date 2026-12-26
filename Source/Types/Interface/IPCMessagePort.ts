/**
 * # Wind/Source/Types/Interface/IPCMessagePort.ts: MessagePort acquisition contract for SharedProcessWorker support.
 *
 * @module Types/Interface/IPCMessagePort
 *
 * @category Interface
 *
 * ## Contract
 *
 * - `acquire(responseChannel, nonce)` establishes a message port for the workbench handshake and returns nothing.
 *
 * ## Limits
 *
 * - Interface only; it defines no port lifecycle or disposal.
 */

/**
 * Message port acquisition surface used by VS Code's `acquirePort()` handshake.
 */
export default interface Interface {

	/** Create the port and post it to the window under `nonce`. */
	readonly acquire: (responseChannel: string, nonce: string) => void;
}
