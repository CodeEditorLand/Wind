import { ValidateIPCChannel } from "./ValidateIPCChannel.js";

/**
 * @module Function/Install/Function/CreateIPCRenderer
 * @description
 * Factory function that creates an IPC renderer interface compatible with VSCode's preload.
 * Provides send/invoke/on/once/removeListener methods for IPC communication.
 *
 * @see {@link Function/Install/Function/ValidateIPCChannel} Channel validator
 * @see {@link Function/Install/Function/Install} Main installation function
 * @category Function
 */

interface IPCRendererEvent {

	senderId?: number;

	[key: string]: unknown;
}

interface IpcRenderer {

	send(Channel: string, ...Args: unknown[]): void;

	invoke(Channel: string, ...Args: unknown[]): Promise<unknown>;

	on(
		Channel: string,

		Listener: (Event: IPCRendererEvent, ...Args: unknown[]) => void,
	): IpcRenderer;

	once(
		Channel: string,

		Listener: (Event: IPCRendererEvent, ...Args: unknown[]) => void,
	): IpcRenderer;

	removeListener(
		Channel: string,

		Listener: (Event: IPCRendererEvent, ...Args: unknown[]) => void,
	): IpcRenderer;
}

/**
 * Creates an IPC renderer interface
 */
export function CreateIPCRenderer(): IpcRenderer {

	const self: IpcRenderer = {
		send: (Channel: string): void => {
			if (!ValidateIPCChannel(Channel)) return;
		},

		invoke: async (Channel: string): Promise<unknown> => {
			if (!ValidateIPCChannel(Channel)) {
				throw new Error(`Invalid IPC channel: ${Channel}`);
			}

			return {};
		},

		on: (
			_Channel: string,

			_Listener: (event: IPCRendererEvent) => void,
		): IpcRenderer => {
			return self;
		},

		once: (
			_Channel: string,

			_Listener: (event: IPCRendererEvent) => void,
		): IpcRenderer => {
			return self;
		},

		removeListener: (
			_Channel: string,

			_Listener: (event: IPCRendererEvent) => void,
		): IpcRenderer => {
			return self;
		},
	};

	return self;
}
