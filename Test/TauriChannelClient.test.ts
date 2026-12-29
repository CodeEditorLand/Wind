/**
 * # Wind/Test/TauriChannelClient.test.ts: R5 renderer IMainProcessService over Tauri IPC binary framing.
 *
 * @module Test/TauriChannelClient
 *
 * ## Contract
 *
 * - `CreateTauriChannelProtocol frames messages through MountainChannelFrame`:
 *   one frame per turn invokes `MountainChannelFrame` with the legacy
 *   `{ frame: number[] }` wire, an invoke reply `{ frame }` and a pushed
 *   `MountainChannelFrame` event both deliver a `VSBuffer`-shaped message
 *   (`buffer` + `byteLength`) to listeners, a malformed frame is ignored,
 *   `dispose()` calls the unlisten handle and stops delivery, and a missing
 *   invoke does not throw.
 * - `CreateTauriChannelProtocol coalesces same-turn frames into one compact
 *   batch invoke`: three synchronous `send` calls produce one
 *   `MountainChannelFrame` invoke with `{ batch: string }` (base64 of
 *   big-endian length-prefixed concatenated frames, pinned to the exact
 *   encoded text and no `frame` field) and its `{ batch }` reply delivers every
 *   reply frame in order.
 * - `CreateTauriChannelProtocol splits an over-limit turn in send order`: a
 *   turn with more frames than `TAURI_COALESCE_MAX_ITEMS` invokes the first
 *   full batch before the remaining frame, preserving send order across
 *   batches.
 * - `CreateTauriChannelProtocol bounds pending frames and in-flight invokes
 *   with explicit refusal`: a frame over `TAURI_COALESCE_MAX_BYTES`, a pending
 *   queue over `TAURI_COALESCE_MAX_ITEMS` frames, and a pending queue over the
 *   byte budget while `TAURI_OUTBOUND_QUEUE_CAPACITY` invokes are in flight
 *   all throw a `TauriChannel backpressure:` error without issuing an extra
 *   invoke.
 * - `CreateTauriChannelProtocol ignores malformed batch replies and
 *   DecodeFrameBatch rejects malformed input`: non-string input, invalid
 *   base64, a truncated header, a length past the buffer, a zero-length frame
 *   and a trailing partial header decode to `null` (a malformed reply delivers
 *   nothing and does not throw), while the encoder/decoder round-trips ordered
 *   frames.
 * - `CreateTauriChannelClient round-trips open/read-file over the vanilla wire`:
 *   with a fake Mountain server built from the vanilla `ChannelServer` on the
 *   same framing (answering both the legacy `{ frame }` and the compact
 *   `{ batch }` invoke), `getChannel("file").call("open", path)` resolves the
 *   server result, `call("read", path)` returns the file content, and two
 *   concurrent calls in one turn coalesce into one `{ batch }` invoke whose
 *   replies resolve both requests - the first frames are the serialized client
 *   context and the renderer `ChannelServer` Initialize response, followed by
 *   `ChannelClient` request / `ChannelServer` response frames (no Wind-private
 *   framing).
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
	TAURI_COALESCE_MAX_BYTES,
	TAURI_COALESCE_MAX_ITEMS,
	TAURI_OUTBOUND_QUEUE_CAPACITY,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import {
	ResolveRoute,
	SelectTransport,
} from "../Source/Configuration/Route.js";

import {
	ChannelFrameCommand,
	ChannelFrameEvent,
	CreateTauriChannelClient,
	CreateTauriChannelProtocol,
	DecodeFrameBatch,
	EncodeFrameBatch,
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

		await vi.waitFor(() =>
			expect(Invoke).toHaveBeenCalledWith("MountainChannelFrame", {
				frame: [1, 2],
			}),
		);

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

		// Disposing only the message listener keeps the protocol sending; the
		// late reply is delivered to no listeners.
		expect(Invoke).toHaveBeenCalledTimes(2);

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

	it("CreateTauriChannelProtocol coalesces same-turn frames into one compact batch invoke", async () => {
		const Invoke = vi.fn(
			async (
				_Command: string,
				_Args?: Record<string, unknown>,
			): Promise<unknown> => ({ batch: "AAAAAgcIAAAAAQk=" }),
		);

		const Protocol = CreateTauriChannelProtocol({
			Invoke,

			Listen: async () => () => {},
		});

		const Received: Uint8Array[] = [];

		Protocol.onMessage((Message) => Received.push(Message.buffer));

		for (const Frame of [
			[1, 2],
			[3],
			[4, 5, 6],
		]) {
			Protocol.send({
				buffer: Uint8Array.from(Frame),

				byteLength: Frame.length,
			});
		}

		await vi.waitFor(() => expect(Invoke).toHaveBeenCalledTimes(1));

		const [Command, Args] = Invoke.mock.calls[0]!;

		expect(Command).toBe("MountainChannelFrame");

		expect(Object.keys(Args ?? {})).toEqual(["batch"]);

		expect(Args?.["batch"]).toBe("AAAAAgECAAAAAQMAAAADBAUG");

		expect(Args?.["frame"]).toBeUndefined();

		expect(Array.isArray(Args?.["batch"])).toBe(false);

		await vi.waitFor(() => expect(Received.length).toBe(2));

		expect(Array.from(Received[0]!)).toEqual([7, 8]);

		expect(Array.from(Received[1]!)).toEqual([9]);

		Protocol.dispose();
	});

	it("CreateTauriChannelProtocol splits an over-limit turn in send order", async () => {
		const Invoke = vi.fn(
			async (
				_Command: string,
				_Args?: Record<string, unknown>,
			): Promise<unknown> => ({}),
		);

		const Protocol = CreateTauriChannelProtocol({
			Invoke,

			Listen: async () => () => {},
		});

		const Total = TAURI_COALESCE_MAX_ITEMS + 1;

		for (let Index = 0; Index < Total; Index += 1) {
			Protocol.send({
				buffer: Uint8Array.of(Index & 0xff),

				byteLength: 1,
			});
		}

		expect(Invoke).toHaveBeenCalledTimes(1);

		const FirstArgs = Invoke.mock.calls[0]![1];

		const FirstFrames = DecodeFrameBatch(FirstArgs?.["batch"]);

		expect(FirstFrames).not.toBeNull();

		expect(FirstFrames!.length).toBe(TAURI_COALESCE_MAX_ITEMS);

		expect(FirstFrames![0]![0]).toBe(0);

		expect(FirstFrames![TAURI_COALESCE_MAX_ITEMS - 1]![0]).toBe(
			(TAURI_COALESCE_MAX_ITEMS - 1) & 0xff,
		);

		await vi.waitFor(() => expect(Invoke).toHaveBeenCalledTimes(2));

		expect(Invoke.mock.calls[1]![1]).toEqual({
			frame: [(Total - 1) & 0xff],
		});

		Protocol.dispose();
	});

	it("CreateTauriChannelProtocol bounds pending frames and in-flight invokes with explicit refusal", async () => {
		const Listen = async () => () => {};

		const OversizedInvoke = vi.fn(
			async (
				_Command: string,
				_Args?: Record<string, unknown>,
			): Promise<unknown> => ({}),
		);

		const Oversized = CreateTauriChannelProtocol({
			Invoke: OversizedInvoke,

			Listen,
		});

		expect(() =>
			Oversized.send({
				buffer: new Uint8Array(TAURI_COALESCE_MAX_BYTES + 1),

				byteLength: TAURI_COALESCE_MAX_BYTES + 1,
			}),
		).toThrow(/TauriChannel backpressure/);

		expect(OversizedInvoke).not.toHaveBeenCalled();

		Oversized.dispose();

		const PendingInvoke = vi.fn(
			(_Command: string, _Args?: Record<string, unknown>) =>
				new Promise<unknown>(() => {}),
		);

		const Protocol = CreateTauriChannelProtocol({
			Invoke: PendingInvoke,

			Listen,
		});

		for (
			let Index = 0;
			Index < TAURI_OUTBOUND_QUEUE_CAPACITY;
			Index += 1
		) {
			Protocol.send({
				buffer: Uint8Array.of(Index & 0xff),

				byteLength: 1,
			});

			await Promise.resolve();
		}

		await vi.waitFor(() =>
			expect(PendingInvoke).toHaveBeenCalledTimes(
				TAURI_OUTBOUND_QUEUE_CAPACITY,
			),
		);

		Protocol.send({ buffer: Uint8Array.of(1), byteLength: 1 });

		await Promise.resolve();

		expect(PendingInvoke).toHaveBeenCalledTimes(
			TAURI_OUTBOUND_QUEUE_CAPACITY,
		);

		for (let Index = 1; Index < TAURI_COALESCE_MAX_ITEMS; Index += 1) {
			Protocol.send({ buffer: Uint8Array.of(1), byteLength: 1 });
		}

		expect(() =>
			Protocol.send({ buffer: Uint8Array.of(1), byteLength: 1 }),
		).toThrow(/TauriChannel backpressure/);

		expect(PendingInvoke).toHaveBeenCalledTimes(
			TAURI_OUTBOUND_QUEUE_CAPACITY,
		);

		Protocol.dispose();

		const ByteInvoke = vi.fn(
			(_Command: string, _Args?: Record<string, unknown>) =>
				new Promise<unknown>(() => {}),
		);

		const ByteBound = CreateTauriChannelProtocol({
			Invoke: ByteInvoke,

			Listen,
		});

		for (
			let Index = 0;
			Index < TAURI_OUTBOUND_QUEUE_CAPACITY;
			Index += 1
		) {
			ByteBound.send({ buffer: Uint8Array.of(1), byteLength: 1 });

			await Promise.resolve();
		}

		await vi.waitFor(() =>
			expect(ByteInvoke).toHaveBeenCalledTimes(
				TAURI_OUTBOUND_QUEUE_CAPACITY,
			),
		);

		ByteBound.send({
			buffer: new Uint8Array(TAURI_COALESCE_MAX_BYTES),

			byteLength: TAURI_COALESCE_MAX_BYTES,
		});

		await Promise.resolve();

		expect(() =>
			ByteBound.send({ buffer: Uint8Array.of(1), byteLength: 1 }),
		).toThrow(/TauriChannel backpressure/);

		ByteBound.dispose();
	});

	it("CreateTauriChannelProtocol ignores malformed batch replies and DecodeFrameBatch rejects malformed input", async () => {
		expect(DecodeFrameBatch(undefined)).toBeNull();

		expect(DecodeFrameBatch("%%% not base64 %%%")).toBeNull();

		expect(DecodeFrameBatch("AAAA")).toBeNull();

		expect(DecodeFrameBatch("AAAABQEC")).toBeNull();

		expect(DecodeFrameBatch("AAAAAA==")).toBeNull();

		expect(DecodeFrameBatch("AAAAAQkA")).toBeNull();

		expect(
			DecodeFrameBatch(
				EncodeFrameBatch([
					Uint8Array.from([1, 2, 3]),
					Uint8Array.from([4]),
				]),
			)?.map((Frame) => Array.from(Frame)),
		).toEqual([
			[1, 2, 3],
			[4],
		]);

		const Invoke = vi.fn(
			async (
				_Command: string,
				_Args?: Record<string, unknown>,
			): Promise<unknown> => ({ batch: "%%% not base64 %%%" }),
		);

		const Protocol = CreateTauriChannelProtocol({
			Invoke,

			Listen: async () => () => {},
		});

		const Received: Uint8Array[] = [];

		Protocol.onMessage((Message) => Received.push(Message.buffer));

		Protocol.send({ buffer: Uint8Array.of(1), byteLength: 1 });

		Protocol.send({ buffer: Uint8Array.of(2), byteLength: 1 });

		await vi.waitFor(() => expect(Invoke).toHaveBeenCalledTimes(1));

		await new Promise<void>((Resolve) => setTimeout(Resolve, 5));

		expect(Received.length).toBe(0);

		Protocol.dispose();
	});

	it("CreateTauriChannelClient round-trips open/read-file over the vanilla wire", async () => {
		const IPC: any =
			await import("../../Rest/Target/Microsoft/VSCode/out/vs/base/parts/ipc/common/ipc.js");

		const VSBuffer = (
			(await import("../../Rest/Target/Microsoft/VSCode/out/vs/base/common/buffer.js")) satisfies any
		).VSBuffer;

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

				const Batched = typeof Args?.["batch"] === "string";

				const Frames = Batched
					? DecodeFrameBatch(Args?.["batch"])
					: Args?.["frame"] !== undefined
						? [Uint8Array.from(Args?.["frame"] as number[])]
						: null;

				if (Frames === null) return undefined;

				for (const Bytes of Frames) {
					if (!ServerReady) {
						// First frame is the serialized client context; the server
						// side constructs its ChannelServer (which replies
						// Initialize).
						ServerReady = true;

						(
							new IPC.ChannelServer(
								ServerProtocol,

								"renderer",
							) satisfies any
						).registerChannel("file", {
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
						ServerListener?.(VSBuffer.wrap(Bytes));
					}
				}

				// Let the server's promise chain settle, then return its replies:
				// a single-frame invoke answers `{ frame }`, a batch invoke answers
				// `{ batch }` with every reply in order (client-side Initialize /
				// cancel frames produce no reply).
				await new Promise<void>((Resolve) => setTimeout(Resolve, 5));

				const Replies: Uint8Array[] = [];

				for (
					let Reply = Outbox.shift();
					Reply !== undefined;
					Reply = Outbox.shift()
				) {
					Replies.push(Reply);
				}

				if (Replies.length === 0) return undefined;

				return Batched
					? { batch: EncodeFrameBatch(Replies) }
					: { frame: Array.from(Replies[0]!) };
			},
		);

		const Client = await CreateTauriChannelClient({
			Invoke,
			Listen: async () => () => {},
		});

		const File = Client.getChannel("file");

		expect(await File.call("open", "/work/a.txt")).toEqual({
			ok: true,
			path: "/work/a.txt",
		});

		expect(await File.call("read", "/work/a.txt")).toBe(
			"hello from Mountain",
		);

		const [Read, Open] = await Promise.all([
			File.call("read", "/work/b.txt"),

			File.call("open", "/work/c.txt"),
		]);

		expect(Read).toBe("hello from Mountain");

		expect(Open).toEqual({ ok: true, path: "/work/c.txt" });

		expect(
			Invoke.mock.calls.some(
				([, Args]) => typeof Args?.["batch"] === "string",
			),
		).toBe(true);

		expect(
			Invoke.mock.calls
				.map(([Command]) => Command)
				.every((Each) => Each === "MountainChannelFrame"),
		).toBe(true);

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
