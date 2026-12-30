/**
 * Build the renderer `IMainProcessService`/`ChannelClient` over a WebSocket to
 * the Node server using vanilla `ipc.net.js` `Protocol` + `Client`.
 */

import ResolveRestModuleBase from "../../../Function/Rest/ResolveRestModuleBase.js";

import type ServerWebSocketClient from "../Type/ServerWebSocketClient.js";

import type ServerWebSocketOptions from "../Type/ServerWebSocketOptions.js";

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

import type WebSocketConstructor from "../Type/WebSocketConstructor.js";

import CreateWebSocketSocketAdapter from "./CreateWebSocketSocketAdapter.js";

import Trace from "../../../Function/TraceMark.js";

export default async (
	URL: string,

	Options: ServerWebSocketOptions = {},
): Promise<ServerWebSocketClient> => {
	// The Rest `out/` tree is generated and outside Wind's `rootDir`; a computed
	// specifier keeps the TypeScript program from following it (TS6059/TS6307)
	// while `ResolveRestModuleBase` supplies the runtime base: the repository
	// layout under Node/vitest, or `/Static/Application/vs/base` inside a
	// browser shell where the packaged host serves the compiled tree.
	const RestBase = ResolveRestModuleBase();

	let VSBuffer: { wrap(Bytes: Uint8Array): VSBufferLike };

	let Protocol: new (Socket: unknown) => unknown;

	let Client: new (Protocol: unknown, ID: string) => any;

	try {
		({ VSBuffer } = (await import(
			/* @vite-ignore */
			`${RestBase}/common/buffer.js`
		)) as { VSBuffer: { wrap(Bytes: Uint8Array): VSBufferLike } });

		({ Protocol, Client } = (await import(
			/* @vite-ignore */
			`${RestBase}/parts/ipc/common/ipc.net.js`
		)) as {
			Protocol: new (Socket: unknown) => unknown;

			Client: new (Protocol: unknown, ID: string) => any;
		});
	} catch (Cause) {
		throw new Error(
			`ServerWebSocketClient unavailable: Rest compiled base modules could not be loaded from ${RestBase} (${
				Cause instanceof Error ? Cause.message : String(Cause)
			})`,
		);
	}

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
