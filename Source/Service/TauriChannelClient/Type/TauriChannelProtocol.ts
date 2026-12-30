/** Structural `IProtocol` shape expected by vanilla `IPCClient`/`ChannelClient`. */

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

export default interface Interface {
	send(Message: VSBufferLike): void;

	onMessage(Listener: (Message: VSBufferLike) => void): { dispose(): void };

	dispose(): void;
}
