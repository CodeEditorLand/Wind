/**
 * Build the renderer `IMainProcessService`/`ChannelClient` over a WebSocket to
 * the Node server using vanilla `ipc.net.js` `Protocol` + `Client`.
 */

import CreateWebSocketSocketAdapter from "./CreateWebSocketSocketAdapter.js";

import type ServerWebSocketClient from "../Type/ServerWebSocketClient.js";

import type ServerWebSocketOptions from "../Type/ServerWebSocketOptions.js";

import Trace from "./Trace.js";

import type VSBufferLike from "../Type/VSBufferLike.js";

import type WebSocketConstructor from "../Type/WebSocketConstructor.js";

export default async (
	URL: string,

	Options: ServerWebSocketOptions = {},
): Promise<ServerWebSocketClient> => {

	// The Rest `out/` tree is generated and outside Wind's `rootDir`; a computed
	// specifier keeps the TypeScript program from following it (TS6059/TS6307)
	// while the runtime resolves the same path.
	const RestOut = "../../../../Rest/Target/Microsoft/VSCode/out/vs/base";

	const { VSBuffer } = (await import(
		/* @vite-ignore */
		`${RestOut}/common/buffer.js`
	)) as { VSBuffer: { wrap(Bytes: Uint8Array): VSBufferLike } };

	const { Protocol, Client } = (await import(
		/* @vite-ignore */
		`${RestOut}/parts/ipc/common/ipc.net.js`
	)) as {
		Protocol: new (Socket: unknown) => unknown;

		Client: new (Protocol: unknown, ID: string) => any;
	};

	const Ctor =
		Options.WebSocket ??
		((): WebSocketConstructor | undefined => {
			const Ctor = (globalThis as { WebSocket?: WebSocketConstructor })
				.WebSocket;

			return typeof Ctor === "function" ? Ctor : undefined;
		})();

	if (Ctor === undefined) {
		throw new Error("ServerWS: no WebSocket implementation available");
	}

	const Wrap =
		Options.Wrap ??
		((Bytes: Uint8Array): VSBufferLike => VSBuffer.wrap(Bytes));

	const Socket = new Ctor(URL);

	const Wrapped = new Protocol(CreateWebSocketSocketAdapter(Socket, Wrap));

	const ClientInstance = new Client(Wrapped, "renderer");

	return {
		dispose: () => {
			try {
				ClientInstance.dispose();
			} catch (Failure) {
				Trace("server-ws", `dispose-error:${String(Failure)}`);
			}

			try {
				Socket.close();
			} catch (Failure) {
				Trace("server-ws", `close-error:${String(Failure)}`);
			}
		},

		getChannel: (ChannelName: string) =>
			ClientInstance.getChannel(ChannelName),

		protocol: Wrapped,

		registerChannel: (ChannelName: string, Channel: unknown) =>
			ClientInstance.registerChannel(ChannelName, Channel),

		socket: Socket,
	};
};
