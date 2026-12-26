/**
 * # Wind/Source/Types/Interface/IPCRenderer.ts: Electron-style IPC renderer contract mirrored from VS Code's preload.
 *
 * @module Types/Interface/IPCRenderer
 *
 * @see {@link Types/Type/IPCMessage} Related message type
 * @category Interface
 *
 * ## Contract
 *
 * - `send(channel, ...args)` emits a fire-and-forget message on `channel`.
 * - `invoke(channel, ...args)` resolves with the host's reply to `channel`.
 * - `on` / `once` register a listener for events on `channel`; `removeListener` and `removeAllListeners` drop registrations.
 *
 * ## Limits
 *
 * - Interface only; it does not prescribe delivery ordering or payload shape.
 */

/**
 * IPC renderer surface exposed to the workbench as `window.vscode.ipcRenderer`.
 */
export default interface Interface {

	/** Emit a message on `channel` without awaiting a reply. */
	readonly send: (channel: string, ...args: unknown[]) => void;

	/** Invoke `channel` and resolve with the host reply. */
	readonly invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;

	/** Subscribe `listener` to `channel` and return an unsubscribe function. */
	readonly on: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => () => void;

	/** Subscribe `listener` to the next event on `channel`. */
	readonly once: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => void;

	/** Remove one previously registered `listener` from `channel`. */
	readonly removeListener: (
		channel: string,

		listener: (event: unknown, ...args: unknown[]) => void,
	) => void;

	/** Remove every listener registered on `channel`. */
	readonly removeAllListeners: (channel: string) => void;
}
