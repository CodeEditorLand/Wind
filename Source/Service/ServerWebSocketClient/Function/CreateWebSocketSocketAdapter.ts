/**
 * Wrap a WebSocket as the `ISocket` the vanilla `ipc.net.js` `Protocol`
 * expects (binary frames, `onData`/`onClose`, `drain`).
 */

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

import type WebSocketLike from "../Type/WebSocketLike.js";

import type WebSocketSocketAdapter from "../Type/WebSocketSocketAdapter.js";

import ToBytes from "./ToBytes.js";

import Trace from "../../../Function/TraceMark.js";

export default (
	Socket: WebSocketLike,

	Wrap: (Bytes: Uint8Array) => VSBufferLike,
): WebSocketSocketAdapter => {
	const DataListeners = new Set<(Data: VSBufferLike) => void>();

	const CloseListeners = new Set<() => void>();

	let Closed = false;

	Socket.binaryType = "arraybuffer";

	Socket.onmessage = (Event) => {
		const Bytes = ToBytes(Event.data);

		if (Bytes === null) {
			Trace("server-ws", "non-binary-frame");

			return;
		}

		const Message = Wrap(Bytes);

		for (const Listener of DataListeners) Listener(Message);
	};

	Socket.onclose = () => {
		Closed = true;

		for (const Listener of CloseListeners) Listener();
	};

	return {
		drain(): Promise<void> {
			if (Closed) {
				return Promise.reject(new Error("ServerWS: socket closed"));
			}

			return Promise.resolve();
		},

		onClose(Listener: () => void): { dispose(): void } {
			CloseListeners.add(Listener);

			return {
				dispose: () => {
					CloseListeners.delete(Listener);
				},
			};
		},

		onData(Listener: (Data: VSBufferLike) => void): { dispose(): void } {
			DataListeners.add(Listener);

			return {
				dispose: () => {
					DataListeners.delete(Listener);
				},
			};
		},

		traceSocketEvent(): void {},

		write(Buffer: VSBufferLike): boolean {
			if (Closed) {
				Trace("server-ws", "write-after-close");

				return false;
			}

			Socket.send(Buffer.buffer);

			return true;
		},
	};
};
