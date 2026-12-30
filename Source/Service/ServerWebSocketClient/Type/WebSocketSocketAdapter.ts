/** Structural `ISocket` shape expected by vanilla `ipc.net.js` `Protocol`. */

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

export default interface Interface {
	write(Buffer: VSBufferLike): boolean;

	drain(): Promise<void>;

	onData(Listener: (Data: VSBufferLike) => void): { dispose(): void };

	onClose(Listener: () => void): { dispose(): void };

	traceSocketEvent(Type: unknown, Data?: unknown): void;
}
