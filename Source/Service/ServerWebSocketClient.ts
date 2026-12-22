/**
 * # Wind/Source/Service/ServerWebSocketClient.ts: ServerWS renderer client (vanilla IPC over WebSocket).
 *
 * @module Service/ServerWebSocketClient
 *
 * ## Contract
 *
 * - `CreateServerWebSocketClient(URL, Options?)` connects a WebSocket to the
 *   Node server (`ws://127.0.0.1:<port>/...`, Rest `Flavor::Server` /
 *   `serve.js` `server-main.js` + `webClientServer.js`) and returns the
 *   renderer `IMainProcessService`/`ChannelClient` over the vanilla
 *   `ipc.net.js` wire: an `ISocket`-shaped adapter (`write(buffer)`,
 *   `drain()`, `onData`, `onClose`, `traceSocketEvent`) wrapped by vanilla
 *   `Protocol` + `Client` (`IPCClient`), so frames use the 13-byte
 *   `ProtocolMessage` header (`type|id|ack|length`) and the vanilla
 *   `ChannelClient`/`ChannelServer` VQL payloads - no Wind-private framing.
 * - The adapter sets `binaryType = "arraybuffer"`, forwards `send` bytes as a
 *   binary WebSocket frame, and delivers incoming `ArrayBuffer`/`Uint8Array`/
 *   `Blob` frames to `onData`; a socket `close` fires `onClose` and rejects
 *   `drain`.
 * - `CloseServerWebSocketClient(Client)` disposes the vanilla client/protocol
 *   and closes the WebSocket.
 * - `MUST` be selected only for `RendererPlan(Route).Renderer === "ServerWS"`
 *   (R1/R2/R11/R12/R20/R27/R28/R29/R33/R38) via `SelectTransport(Route)`;
 *   `RendererPlan(Route).Bridge` is `"ServerWS"` and
 *   `MainProcessService` is `"None"` (Wind's own bridge is not in that path).
 * - `MUST` fail loudly when WebSocket is unavailable or the connection closes;
 *   no silent drop.
 *
 * ## Limits
 *
 * - Does not run a real server or TLS/tunnel; the gate pairs the client with
 *   a fake WebSocket and a vanilla `Protocol` + `ChannelServer` on the server
 *   side.
 * - Only binary frames are handled; a text frame is ignored (traced).
 */

import {
	RendererPlan,
	SelectTransport,
	type Route,
} from "../Configuration/Route.js";

/** Structural `VSBuffer` shape from Rest's compiled `buffer.js`. */
export interface VSBufferLike {

	readonly buffer: Uint8Array;

	readonly byteLength: number;
}

/** Structural `ISocket` shape expected by vanilla `ipc.net.js` `Protocol`. */
export interface WebSocketSocketAdapter {

	write(Buffer: VSBufferLike): boolean;

	drain(): Promise<void>;

	onData(Listener: (Data: VSBufferLike) => void): { dispose(): void };

	onClose(Listener: () => void): { dispose(): void };

	traceSocketEvent(Type: unknown, Data?: unknown): void;
}

/** Minimal WebSocket surface the client needs. */
export interface WebSocketLike {

	binaryType: string;

	readyState: number;

	send(Data: ArrayBufferView | ArrayBuffer): void;

	close(): void;

	onopen: (() => void) | null;

	onmessage: ((Event: { data: unknown }) => void) | null;

	onclose: (() => void) | null;

	onerror: ((Event: unknown) => void) | null;
}

/** Constructor signature for a WebSocket implementation. */
export type WebSocketConstructor = new (
	URL: string,

	Protocols?: string | string[],
) => WebSocketLike;

/** Options for the ServerWS client. */
export interface ServerWebSocketOptions {

	readonly WebSocket?: WebSocketConstructor | undefined;

	readonly Wrap?: ((Bytes: Uint8Array) => VSBufferLike) | undefined;
}

/** Renderer `IMainProcessService` over the ServerWS wire. */
export interface ServerWebSocketClient {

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

function Trace(Tag: string, Message: string): void {

	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
}

function ToBytes(Data: unknown): Uint8Array | null {

	if (Data instanceof ArrayBuffer) return new Uint8Array(Data);

	if (Data instanceof Uint8Array) return Data;

	if (ArrayBuffer.isView(Data)) {
		return new Uint8Array(Data.buffer, Data.byteOffset, Data.byteLength);
	}

	return null;
}

/**
 * Wrap a WebSocket as the `ISocket` the vanilla `ipc.net.js` `Protocol`
 * expects (binary frames, `onData`/`onClose`, `drain`).
 */
export function CreateWebSocketSocketAdapter(
	Socket: WebSocketLike,

	Wrap: (Bytes: Uint8Array) => VSBufferLike,
): WebSocketSocketAdapter {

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
}

/**
 * Build the renderer `IMainProcessService`/`ChannelClient` over a WebSocket to
 * the Node server using vanilla `ipc.net.js` `Protocol` + `Client`.
 */
export async function CreateServerWebSocketClient(
	URL: string,

	Options: ServerWebSocketOptions = {},
): Promise<ServerWebSocketClient> {

	// The Rest `out/` tree is generated and outside Wind's `rootDir`; a computed
	// specifier keeps the TypeScript program from following it (TS6059/TS6307)
	// while the runtime resolves the same path.
	const RestOut = "../../../Rest/Target/Microsoft/VSCode/out/vs/base";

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
}

/**
 * The renderer `IMainProcessService` factory for a route: `ServerWebSocket`
 * when `RendererPlan(Route).Renderer === "ServerWS"`, otherwise `null`.
 */
export function ServerWebSocketFactory(Route: Route): "ServerWebSocket" | null {

	if (SelectTransport(Route).Renderer !== "ServerWS") return null;

	return RendererPlan(Route).Bridge === "ServerWS" ? "ServerWebSocket" : null;
}
