/** Renderer `IMainProcessService` over the ServerWS wire. */

import type WebSocketLike from "./WebSocketLike.js";

export default interface Interface {

	getChannel(ChannelName: string): {
		call<T>(
			Command: string,

			Argument?: unknown,

			CancellationToken?: unknown,
		): Promise<T>;

		listen<T>(
			Event: string,

			Argument?: unknown,
		): (Listener: (Event: T) => void) => { dispose(): void };
	};

	registerChannel(ChannelName: string, Channel: unknown): void;

	dispose(): void;

	readonly socket: WebSocketLike;

	readonly protocol: unknown;
}
