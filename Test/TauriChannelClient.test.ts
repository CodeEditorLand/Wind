/**
 * # Wind/Test/TauriChannelClient.test.ts: R5 renderer IMainProcessService over Tauri IPC binary framing.
 *
 * @module Test/TauriChannelClient
 *
 * ## Contract
 *
 * - `CreateTauriChannelProtocol frames messages through MountainChannelFrame`:
 *   `send` invokes `MountainChannelFrame` with `{ frame: number[] }`, an
 *   invoke reply `{ frame }` and a pushed `MountainChannelFrame` event both
 *   deliver a `VSBuffer`-shaped message (`buffer` + `byteLength`) to listeners,
 *   a malformed frame is ignored, `dispose()` calls the unlisten handle and
 *   stops delivery, and a missing invoke does not throw.
 * - `CreateTauriChannelClient round-trips open/read-file over the vanilla wire`:
 *   with a fake Mountain server built from the vanilla `ChannelServer` on the
 *   same framing, `getChannel("file").call("open", path)` resolves the server
 *   result and `call("read", path)` returns the file content - the first frame
 *   is the serialized client context, followed by `ChannelClient` request /
 *   `ChannelServer` response frames (no Wind-private framing).
 * - `CreateTauriChannelClient exposes registerChannel and dispose`: `dispose()`
 *   tears down the client and protocol without throwing.
 * - `MainProcessServiceFactory maps the route selection`: `TauriChannelClient`
 *   for vanilla `TauriChannel` routes, `TauriMainProcessService` for `Sky` /
 *   `TauriEvents`, and `null` for `ServerWS`/`ElectronIPC`/`None`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - The Mountain side is a fake `ChannelServer` wired to the same invoke/event
 *   framing; no live Tauri host or Mountain R5 command is exercised.
 * - Server-pushed event frames after the first response are covered at the
 *   protocol level (`onMessage` via the pushed event), not through `listen`.
 */

import { describe, expect, it, vi } from "vitest";

import {
	ResolveRoute,
	SelectTransport,
} from "../Source/Configuration/Route.js";

import {
	ChannelFrameCommand,
	ChannelFrameEvent,
	CreateTauriChannelClient,
	CreateTauriChannelProtocol,
	MainProcessServiceFactory,
} from "../Source/Service/TauriChannelClient.js";

describe("Wind R5 TauriChannel renderer", () => {
	it("CreateTauriChannelProtocol frames messages through MountainChannelFrame", async () => {
		const Invoke = vi.fn(async () => ({ frame: [3, 4] }));

		const Handlers: {
			Event: string;

			Handler: (Event: { payload: unknown }) => void;
		}[] = [];

		const Unlisten = vi.fn();

		const Listen = vi.fn(
			async (
				Event: string,

				Handler: (Event: { payload: unknown }) => void,
			) => {
				Handlers.push({ Event, Handler });

				return Unlisten;
			},
		);

		const Protocol = CreateTauriChannelProtocol({ Invoke, Listen });

		expect(ChannelFrameCommand).toBe("MountainChannelFrame");

		expect(ChannelFrameEvent).toBe("MountainChannelFrame");

		const Received: Uint8Array[] = [];

		const Disposable = Protocol.onMessage((Message) =>
			Received.push(Message.buffer),
		);

		Protocol.send({
			buffer: Uint8Array.from([1, 2]),

			byteLength: 2,
		});

		expect(Invoke).toHaveBeenCalledWith("MountainChannelFrame", {
			frame: [1, 2],
		});

		await vi.waitFor(() => expect(Received.length).toBe(1));

		expect(Array.from(Received[0]!)).toEqual([3, 4]);

		await vi.waitFor(() => expect(Handlers.length).toBe(1));

		expect(Handlers[0]?.Event).toBe("MountainChannelFrame");

		Handlers[0]?.Handler({ payload: { frame: [5, 6] } });

		expect(Array.from(Received[1]!)).toEqual([5, 6]);

		Handlers[0]?.Handler({ payload: { frame: "not-a-frame" } });

		expect(Received.length).toBe(2);

		Disposable.dispose();

		Protocol.send({
			buffer: Uint8Array.from([7]),

			byteLength: 1,
		});

		await new Promise<void>((Resolve) => setTimeout(Resolve, 10));

		expect(Received.length).toBe(2);

		Protocol.dispose();

		expect(Unlisten).toHaveBeenCalled();

		const NoHost = CreateTauriChannelProtocol({
			Invoke: undefined,
			Listen: async () => () => {},
		});

		expect(() =>
			NoHost.send({ buffer: Uint8Array.from([1]), byteLength: 1 }),
		).not.toThrow();

		NoHost.dispose();
	});

	it("CreateTauriChannelClient round-trips open/read-file over the vanilla wire", async () => {
		const Ipc: any =
			await import("../../Rest/Target/Microsoft/VSCode/out/vs/base/parts/ipc/common/ipc.js");

		const BufferModule: any =
			await import("../../Rest/Target/Microsoft/VSCode/out/vs/base/common/buffer.js");

		const VSBuffer = BufferModule.VSBuffer;

		let ServerListener: ((Message: any) => void) | undefined;

		const Outbox: Uint8Array[] = [];

		const ServerProtocol = {
			onMessage: (Listener: (Message: any) => void) => {
				ServerListener = Listener;

				return { dispose: () => {} };
			},

			send: (Message: any) => {
				Outbox.push(new Uint8Array(Message.buffer));
			},
		};

		let ServerReady = false;

		const Invoke = vi.fn(
			async (Command: string, Args?: Record<string, unknown>) => {
				if (Command !== "MountainChannelFrame") return undefined;

				const Frame = VSBuffer.wrap(
					Uint8Array.from(Args?.["frame"] as number[]),
				);

				if (!ServerReady) {
					// First frame is the serialized client context; the server side
					// constructs its ChannelServer (which replies Initialize).
					ServerReady = true;

					const Server: any = new Ipc.ChannelServer(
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
								return "hello from Mountain";
							}

							return undefined;
						},

						listen: () => ({ dispose: () => {} }),
					});
				} else {
					ServerListener?.(Frame);
				}

				// Let the server's promise chain settle, then return its frame if any
				// (client-side Initialize / cancel frames produce no reply).
				await new Promise<void>((Resolve) => setTimeout(Resolve, 5));

				const Reply = Outbox.shift();

				return Reply === undefined
					? undefined
					: { frame: Array.from(Reply) };
			},
		);

		const Client = await CreateTauriChannelClient({
			Invoke,
			Listen: async () => () => {},
		});

		const File = Client.getChannel("file");

		const Opened = await File.call("open", "/work/a.txt");

		expect(Opened).toEqual({ ok: true, path: "/work/a.txt" });

		const Content = await File.call("read", "/work/a.txt");

		expect(Content).toBe("hello from Mountain");

		const Commands = Invoke.mock.calls.map(([Command]) => Command);

		expect(Commands.every((Each) => Each === "MountainChannelFrame")).toBe(
			true,
		);

		expect(() => Client.registerChannel("noop", {})).not.toThrow();

		expect(() => Client.dispose()).not.toThrow();
	});

	it("MainProcessServiceFactory maps the route selection", () => {
		expect(
			MainProcessServiceFactory(
				SelectTransport(ResolveRoute({ LandRoute: "IPC" })),
			),
		).toBe("TauriChannelClient");

		expect(
			MainProcessServiceFactory(
				SelectTransport(ResolveRoute({ LandRoute: "Static" })),
			),
		).toBe("TauriChannelClient");

		expect(
			MainProcessServiceFactory(
				SelectTransport(ResolveRoute({ LandRoute: "Legacy" })),
			),
		).toBe("TauriMainProcessService");

		expect(
			MainProcessServiceFactory(
				SelectTransport(ResolveRoute({ Variant: "Mountain" })),
			),
		).toBe("TauriMainProcessService");

		expect(
			MainProcessServiceFactory(
				SelectTransport(ResolveRoute({ LandRoute: "Server" })),
			),
		).toBeNull();

		expect(
			MainProcessServiceFactory(
				SelectTransport(ResolveRoute({ Variant: "Browser" })),
			),
		).toBeNull();
	});
});
