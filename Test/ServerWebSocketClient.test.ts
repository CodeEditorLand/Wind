/**
 * # Wind/Test/ServerWebSocketClient.test.ts: ServerWS renderer client gate.
 *
 * @module Test/ServerWebSocketClient
 *
 * ## Contract
 *
 * - `CreateWebSocketSocketAdapter frames binary data`: sets `binaryType =
 *   "arraybuffer"`, delivers `ArrayBuffer`/`Uint8Array` frames to `onData`
 *   listeners, ignores text frames, writes binary frames via `send`, rejects
 *   `drain` after `close` and fires `onClose`.
 * - `CreateServerWebSocketClient round-trips open/read-file over the vanilla ipc.net wire`:
 *   paired with a fake WebSocket and a server-side vanilla `Protocol` +
 *   `ChannelServer` (same 13-byte `ProtocolMessage` framing), `getChannel("file").call("open", path)`
 *   resolves the server result and `call("read", path)` returns the content;
 *   `dispose()` closes the socket.
 * - `ServerWebSocketFactory selects ServerWebSocket only for ServerWS routes`:
 *   R12/R20/R28/R38 (and R1/R29) → `"ServerWebSocket"`; R30 (TauriChannel),
 *   R15 (WebSocketDirect), R5, R7 → `null`.
 * - `CreateServerWebSocketClient fails loudly without a WebSocket` implementation.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a fake WebSocket pair and a fake server `ChannelServer`; no real
 *   Node server (`serve.js`) is started.
 */

import { describe, expect, it, vi } from "vitest";

import { ResolveRoute } from "../Source/Configuration/Route.js";

import {
	CreateServerWebSocketClient,
	CreateWebSocketSocketAdapter,
	ServerWebSocketFactory,
} from "../Source/Service/ServerWebSocketClient.js";

class FakeWebSocket {

	binaryType = "blob";

	readyState = 0;

	sent: Uint8Array[] = [];

	closed = false;

	onopen: (() => void) | null = null;

	onmessage: ((Event: { data: unknown }) => void) | null = null;

	onclose: (() => void) | null = null;

	onerror: ((Event: unknown) => void) | null = null;

	constructor(readonly url: string) {}

	send(Data: ArrayBufferView | ArrayBuffer): void {
		const Bytes =
			Data instanceof ArrayBuffer
				? new Uint8Array(Data)

				: new Uint8Array(Data.buffer, Data.byteOffset, Data.byteLength);

		this.sent.push(Bytes);
	}

	close(): void {
		this.closed = true;

		this.readyState = 3;

		this.onclose?.();
	}

	deliver(Bytes: Uint8Array): void {
		this.onmessage?.({ data: Bytes.buffer.slice(0) });
	}
}

describe("Wind ServerWS renderer client", () => {
	it("CreateWebSocketSocketAdapter frames binary data", () => {
		const Socket = new FakeWebSocket("ws://127.0.0.1:8129/");

		const Adapter = CreateWebSocketSocketAdapter(Socket, (Bytes) => ({
			buffer: Bytes,

			byteLength: Bytes.byteLength,
		}));

		expect(Socket.binaryType).toBe("arraybuffer");

		const Received: Uint8Array[] = [];

		const Closed = vi.fn();

		Adapter.onData((Message) => Received.push(Message.buffer));

		Adapter.onClose(Closed);

		Socket.deliver(Uint8Array.from([1, 2, 3]));

		expect(Array.from(Received[0]!)).toEqual([1, 2, 3]);

		Socket.onmessage?.({ data: "text-frame" });

		expect(Received.length).toBe(1);

		expect(
			Adapter.write({ buffer: Uint8Array.from([4, 5]), byteLength: 2 }),
		).toBe(true);

		expect(Array.from(Socket.sent[0]!)).toEqual([4, 5]);

		Socket.close();

		expect(Closed).toHaveBeenCalled();

		expect(
			Adapter.write({ buffer: Uint8Array.from([6]), byteLength: 1 }),
		).toBe(false);

		return expect(Adapter.drain()).rejects.toThrow(
			"ServerWS: socket closed",
		);
	});

	it("CreateServerWebSocketClient round-trips open/read-file over the vanilla ipc.net wire", async () => {
		const Ipc: any =
			await import("../../Rest/Target/Microsoft/VSCode/out/vs/base/parts/ipc/common/ipc.js");

		const IpcNet: any =
			await import("../../Rest/Target/Microsoft/VSCode/out/vs/base/parts/ipc/common/ipc.net.js");

		const BufferModule: any =
			await import("../../Rest/Target/Microsoft/VSCode/out/vs/base/common/buffer.js");

		const VSBuffer = BufferModule.VSBuffer;

		let ClientSocket: FakeWebSocket | undefined;

		class TestWebSocket extends FakeWebSocket {
			constructor(Url: string) {
				super(Url);

				ClientSocket = this;
			}
		}

		// Server-side socket paired with the client socket through the vanilla
		// Protocol framing (13-byte ProtocolMessage header + VQL payload).
		const ServerDataListeners = new Set<(Data: any) => void>();

		const ServerProtocolSocket = {
			drain: async () => {},

			onClose: () => ({ dispose: () => {} }),

			onData: (Listener: (Data: any) => void) => {
				ServerDataListeners.add(Listener);

				return { dispose: () => ServerDataListeners.delete(Listener) };
			},

			traceSocketEvent: () => {},

			write: (Buffer: any) => {
				ClientSocket?.deliver(new Uint8Array(Buffer.buffer));

				return true;
			},
		};

		const ServerProtocol = new IpcNet.Protocol(ServerProtocolSocket);

		let ServerReady = false;

		ServerProtocol.onMessage((_Message: any) => {
			if (!ServerReady) {
				ServerReady = true;

				const Server = new Ipc.ChannelServer(
					ServerProtocol,

					"renderer",
				);

				Server.registerChannel("file", {
					call: async (
						_Context: unknown,

						Command: string,

						Argument: unknown,
					) => {
						if (Command === "open") {
							return { ok: true, path: Argument };
						}

						if (Command === "read") {
							return "hello from server";
						}

						return undefined;
					},

					listen: () => ({ dispose: () => {} }),
				});
			}
		});

		// Deliver client frames to the server protocol as they are sent.
		const Client = await CreateServerWebSocketClient(
			"ws://127.0.0.1:8129/",

			{
				WebSocket: TestWebSocket as any,
			},
		);

		expect(ClientSocket?.url).toBe("ws://127.0.0.1:8129/");

		const Pump = setInterval(() => {
			const Sent = ClientSocket?.sent.shift();

			if (Sent === undefined) return;

			const Frame = VSBuffer.wrap(Sent);

			for (const Listener of ServerDataListeners) Listener(Frame);
		}, 1);

		const File = Client.getChannel("file");

		const Opened = await File.call("open", "/work/a.txt");

		expect(Opened).toEqual({ ok: true, path: "/work/a.txt" });

		const Content = await File.call("read", "/work/a.txt");

		expect(Content).toBe("hello from server");

		clearInterval(Pump);

		Client.dispose();

		expect(ClientSocket?.closed).toBe(true);
	});

	it("ServerWebSocketFactory selects ServerWebSocket only for ServerWS routes", () => {
		for (const Id of [
			"R1",

			"R2",

			"R11",

			"R12",

			"R20",

			"R27",

			"R28",

			"R29",

			"R38",
		]) {
			expect(
				ServerWebSocketFactory(ResolveRoute({ LandRoute: Id })),

				Id,
			).toBe("ServerWebSocket");
		}

		for (const Id of ["R5", "R7", "R15", "R30", "R33"]) {
			expect(
				ServerWebSocketFactory(ResolveRoute({ LandRoute: Id })),

				Id,
			).toBeNull();
		}
	});

	it("CreateServerWebSocketClient fails loudly without a WebSocket implementation", async () => {
		const Previous = (globalThis as any).WebSocket;

		delete (globalThis as any).WebSocket;

		try {
			await expect(
				CreateServerWebSocketClient("ws://127.0.0.1:8129/", {
					WebSocket: undefined,
				}),
			).rejects.toThrow(
				"ServerWS: no WebSocket implementation available",
			);
		} finally {
			(globalThis as any).WebSocket = Previous;
		}
	});
});
