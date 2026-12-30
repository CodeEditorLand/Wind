/**
 * # Wind/Test/NativeH2Transport.test.ts: NativeH2 bidi stream queue bound and write backpressure.
 *
 * @module Test/NativeH2Transport
 *
 * ## Contract
 *
 * - `OpenStream bounds the pre-connect queue`: writing more than the authored
 *   Transport Policy `gRPC_SINK_CAPACITY` frames before the HTTP/2 session
 *   connects makes the overflowing `gRPCSession.Notify` reject with a typed
 *   `gRPCError` (`ResourceExhausted`) and the overflowing `gRPCSession.Call`
 *   reject the same way; the admitted frames are not lost.
 * - `OpenStream flushes pre-connect frames FIFO once connected`: frames queued
 *   before `connect` are written to the HTTP/2 stream in send order.
 * - `OpenStream keeps Cancel best-effort`: when the queue is full, `Cancel`
 *   (and a missing correlation id) never throws and does not reject the held
 *   call; disposal still settles it.
 * - `OpenStream honours connected-stream backpressure`: after `write()` returns
 *   `false`, subsequent frames are queued (not written) and resume in FIFO
 *   order on the stream's `drain` event; the queue is bounded by
 *   `gRPC_SINK_CAPACITY` and overflow refuses explicitly without dropping
 *   admitted frames.
 * - `OpenStream surfaces a stream write failure`: a throwing HTTP/2 `write()`
 *   becomes a typed `gRPCError` instead of a silently dropped frame.
 * - `OpenStream defers End until queued frames flush`: `End()` does not close
 *   the writable side before every admitted frame has been written, both
 *   across connect and across a drain.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a fake `node:http2` module/session/stream injected through the
 *   transport's `TransportOptions.HTTP2` seam; no live HTTP/2 or Vine server
 *   is exercised.
 */

import { EventEmitter } from "node:events";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { gRPC_SINK_CAPACITY } from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import {
	CreateNativeH2Transport,
	CreategRPCChannelClient,
	type gRPCChannelClient,
	type gRPCStreamSession,
} from "../Source/Service/gRPCChannelClient.js";

import {
	DecodeEnvelope,
	DecodeGenericNotification,
	EncodeEnvelopeNotification,
	EncodeGenericNotification,
	gRPCError,
	gRPCStatus,
	Unframe,
} from "../Source/Transport/Codec.js";

class FakeStream extends EventEmitter {
	readonly Writes: Uint8Array[] = [];

	AcceptWrites = true;

	ThrowOnWrite: Error | undefined;

	writableNeedDrain = false;

	EndCalled = false;

	Closed = false;

	write(Chunk: Uint8Array): boolean {
		if (this.ThrowOnWrite !== undefined) throw this.ThrowOnWrite;

		this.Writes.push(new Uint8Array(Chunk));

		if (!this.AcceptWrites) {
			this.writableNeedDrain = true;

			return false;
		}

		return true;
	}

	end(): void {
		this.EndCalled = true;
	}

	close(): void {
		this.Closed = true;
	}

	ReleaseDrain(): void {
		this.writableNeedDrain = false;

		this.emit("drain");
	}
}

class FakeSession extends EventEmitter {
	closed = false;

	destroyed = false;

	readonly Streams: FakeStream[] = [];

	request(_Headers: Record<string, string>): FakeStream {
		const Stream = new FakeStream();

		this.Streams.push(Stream);

		return Stream;
	}

	destroy(): void {
		this.destroyed = true;
	}
}

const HTTP2State: {
	Connect: ((Origin: string) => FakeSession) | undefined;

	LastSession: FakeSession | undefined;
} = {
	Connect: undefined,

	LastSession: undefined,
};

const FakeHTTP2 = (): typeof import("node:http2") =>
	({
		connect: (Origin: string) => {
			const Session = HTTP2State.Connect!(Origin);

			HTTP2State.LastSession = Session;

			return Session;
		},
	}) as unknown as typeof import("node:http2");

const EnvelopeBytes = (Method: string): Uint8Array =>
	EncodeEnvelopeNotification(
		EncodeGenericNotification({
			Method,

			Parameter: new Uint8Array(0),
		}),
	);

const DecodeNotificationMethod = (Bytes: Uint8Array): string => {
	const Unframed = Unframe(Bytes);

	expect(Unframed).toBeDefined();

	const Envelope = DecodeEnvelope(Unframed!);

	expect(Envelope.Notification).toBeDefined();

	return DecodeGenericNotification(Envelope.Notification!).Method;
};

const OpenSession = async (): Promise<{
	Client: gRPCChannelClient;

	Session: gRPCStreamSession;

	Fake: FakeSession;
}> => {
	const Client = CreategRPCChannelClient({
		Endpoint: "http://127.0.0.1:50051",

		Strategy: "NativeH2",

		Transport: CreateNativeH2Transport(
			"http://127.0.0.1:50051",

			undefined,

			undefined,

			{ HTTP2: FakeHTTP2() },
		),
	});

	const Session = Client.OpenStream();

	await vi.waitFor(() => expect(HTTP2State.LastSession).toBeDefined());

	return { Client, Fake: HTTP2State.LastSession!, Session };
};

beforeEach(() => {
	HTTP2State.LastSession = undefined;

	HTTP2State.Connect = () => new FakeSession();
});

describe("Wind NativeH2 bidi stream queue and backpressure", () => {
	it("OpenStream bounds the pre-connect queue and refuses overflow in Call and Notify", async () => {
		const { Client, Fake, Session } = await OpenSession();

		for (let Index = 0; Index < gRPC_SINK_CAPACITY; Index += 1) {
			await Session.Notify("queued", [Index]);
		}

		// Still pre-connect: nothing was written to an HTTP/2 stream yet.
		expect(Fake.Streams.length).toBe(0);

		const NotifyFailure = await Session.Notify("overflow", []).catch(
			(Error: unknown) => Error,
		);

		expect(NotifyFailure).toBeInstanceOf(gRPCError);

		expect((NotifyFailure as gRPCError).Status).toBe(
			gRPCStatus.ResourceExhausted,
		);

		expect((NotifyFailure as gRPCError).message).toContain(
			"stream-queue-overflow",
		);

		const CallFailure = await Session.Call("overflow", [], {
			CorrelationID: "overflow-call",
		}).catch((Error: unknown) => Error);

		expect(CallFailure).toBeInstanceOf(gRPCError);

		expect((CallFailure as gRPCError).Status).toBe(
			gRPCStatus.ResourceExhausted,
		);

		expect(Client.IdentifierOf("overflow-call")).toBeUndefined();

		// Refusal did not corrupt the admitted queue: connecting flushes exactly
		// the capacity frames that were admitted, in order.
		Fake.emit("connect");

		await vi.waitFor(() =>
			expect(Fake.Streams[0]?.Writes.length).toBe(gRPC_SINK_CAPACITY),
		);

		const Methods = Fake.Streams[0]!.Writes.map(DecodeNotificationMethod);

		expect(Methods.every((Method) => Method === "queued")).toBe(true);

		Session.Dispose();

		Client.dispose();
	});

	it("OpenStream flushes pre-connect frames in FIFO order once connected", async () => {
		const { Client, Fake, Session } = await OpenSession();

		await Session.Notify("first", [1]);

		await Session.Notify("second", [2]);

		await Session.Notify("third", [3]);

		expect(Fake.Streams.length).toBe(0);

		Fake.emit("connect");

		await vi.waitFor(() => expect(Fake.Streams[0]?.Writes.length).toBe(3));

		expect(Fake.Streams[0]!.Writes.map(DecodeNotificationMethod)).toEqual([
			"first",

			"second",

			"third",
		]);

		Session.Dispose();

		Client.dispose();
	});

	it("OpenStream keeps Cancel best-effort when the outbound queue is full", async () => {
		const { Client, Session } = await OpenSession();

		const Held = Session.Call("hold", [], {
			CorrelationID: "held-1",
		});

		await vi.waitFor(() =>
			expect(Client.IdentifierOf("held-1")).toBeDefined(),
		);

		for (let Index = 0; Index < gRPC_SINK_CAPACITY - 1; Index += 1) {
			await Session.Notify("queued", [Index]);
		}

		// The queue is full: Cancel writes a cancel envelope through the same
		// bounded stream, and must swallow the refusal instead of throwing.
		expect(() => Session.Cancel("held-1")).not.toThrow();

		expect(() => Session.Cancel("missing")).not.toThrow();

		// Cancel is best-effort: the held call stays pending until disposal.
		Session.Dispose();

		await expect(Held).rejects.toBeInstanceOf(gRPCError);

		Client.dispose();
	});

	it("OpenStream honours connected-stream backpressure and resumes FIFO on drain", async () => {
		const { Client, Fake, Session } = await OpenSession();

		Fake.emit("connect");

		await vi.waitFor(() => expect(Fake.Streams.length).toBe(1));

		const Stream = Fake.Streams[0]!;

		Stream.AcceptWrites = false;

		await Session.Notify("one", [1]);

		// The first frame is accepted but write() returned false.
		expect(Stream.Writes.length).toBe(1);

		await Session.Notify("two", [2]);

		await Session.Notify("three", [3]);

		// Backpressured frames wait in the bounded queue, not on the stream.
		expect(Stream.Writes.length).toBe(1);

		Stream.AcceptWrites = true;

		Stream.ReleaseDrain();

		await vi.waitFor(() => expect(Stream.Writes.length).toBe(3));

		expect(Stream.Writes.map(DecodeNotificationMethod)).toEqual([
			"one",

			"two",

			"three",
		]);

		Session.Dispose();

		Client.dispose();
	});

	it("OpenStream bounds the backpressure queue without dropping admitted frames", async () => {
		const { Client, Fake, Session } = await OpenSession();

		Fake.emit("connect");

		await vi.waitFor(() => expect(Fake.Streams.length).toBe(1));

		const Stream = Fake.Streams[0]!;

		Stream.AcceptWrites = false;

		await Session.Notify("backpressure", [0]);

		expect(Stream.Writes.length).toBe(1);

		for (let Index = 0; Index < gRPC_SINK_CAPACITY; Index += 1) {
			await Session.Notify("queued", [Index]);
		}

		const Overflow = await Session.Notify("overflow", []).catch(
			(Error: unknown) => Error,
		);

		expect(Overflow).toBeInstanceOf(gRPCError);

		expect((Overflow as gRPCError).Status).toBe(
			gRPCStatus.ResourceExhausted,
		);

		const CallOverflow = await Session.Call("overflow", [], {
			CorrelationID: "overflow-call",
		}).catch((Error: unknown) => Error);

		expect(CallOverflow).toBeInstanceOf(gRPCError);

		expect((CallOverflow as gRPCError).Status).toBe(
			gRPCStatus.ResourceExhausted,
		);

		expect(Client.IdentifierOf("overflow-call")).toBeUndefined();

		// Drain the queue: every admitted frame is written in order, and the
		// refused frames never reached the stream.
		Stream.AcceptWrites = true;

		Stream.ReleaseDrain();

		await vi.waitFor(() =>
			expect(Stream.Writes.length).toBe(gRPC_SINK_CAPACITY + 1),
		);

		const Methods = Stream.Writes.map(DecodeNotificationMethod);

		expect(Methods[0]).toBe("backpressure");

		expect(Methods.slice(1).every((Method) => Method === "queued")).toBe(
			true,
		);

		Session.Dispose();

		Client.dispose();
	});

	it("OpenStream surfaces a stream write failure as a typed gRPCError instead of dropping the frame", async () => {
		const { Client, Fake, Session } = await OpenSession();

		Fake.emit("connect");

		await vi.waitFor(() => expect(Fake.Streams.length).toBe(1));

		const Stream = Fake.Streams[0]!;

		Stream.ThrowOnWrite = new Error("stream closed");

		const NotifyFailure = await Session.Notify("lost", []).catch(
			(Error: unknown) => Error,
		);

		expect(NotifyFailure).toBeInstanceOf(gRPCError);

		expect((NotifyFailure as gRPCError).Status).toBe(
			gRPCStatus.Unavailable,
		);

		expect((NotifyFailure as gRPCError).message).toContain(
			"stream-write:stream closed",
		);

		const CallFailure = await Session.Call("lost", []).catch(
			(Error: unknown) => Error,
		);

		expect(CallFailure).toBeInstanceOf(gRPCError);

		expect((CallFailure as gRPCError).Status).toBe(gRPCStatus.Unavailable);

		Session.Dispose();

		Client.dispose();
	});

	it("CreateNativeH2Transport OpenStream defers End until queued frames flush", async () => {
		const Transport = CreateNativeH2Transport(
			"http://127.0.0.1:50051",

			undefined,

			undefined,

			{ HTTP2: FakeHTTP2() },
		);

		const Open = Transport.OpenStream;

		expect(Open).toBeDefined();

		const Stream = Open!("/Vine.RendererService/OpenStream", () => {});

		await vi.waitFor(() => expect(HTTP2State.LastSession).toBeDefined());

		const Fake = HTTP2State.LastSession!;

		Stream.Write(EnvelopeBytes("first"));

		Stream.End();

		// Pre-connect: End must not run before the queued frame is written.
		expect(Fake.Streams.length).toBe(0);

		Fake.emit("connect");

		await vi.waitFor(() => expect(Fake.Streams[0]?.Writes.length).toBe(1));

		const Connected = Fake.Streams[0]!;

		expect(DecodeNotificationMethod(Connected.Writes[0]!)).toBe("first");

		expect(Connected.EndCalled).toBe(true);

		Stream.Dispose();

		Transport.Dispose();
	});

	it("CreateNativeH2Transport OpenStream defers End across a drain", async () => {
		const Transport = CreateNativeH2Transport(
			"http://127.0.0.1:50051",

			undefined,

			undefined,

			{ HTTP2: FakeHTTP2() },
		);

		const Open = Transport.OpenStream;

		expect(Open).toBeDefined();

		const Stream = Open!("/Vine.RendererService/OpenStream", () => {});

		await vi.waitFor(() => expect(HTTP2State.LastSession).toBeDefined());

		const Fake = HTTP2State.LastSession!;

		Fake.emit("connect");

		await vi.waitFor(() => expect(Fake.Streams.length).toBe(1));

		const Connected = Fake.Streams[0]!;

		Connected.AcceptWrites = false;

		Stream.Write(EnvelopeBytes("one"));

		Stream.Write(EnvelopeBytes("two"));

		Stream.End();

		// "two" is still queued, so the writable side stays open.
		expect(Connected.Writes.length).toBe(1);

		expect(Connected.EndCalled).toBe(false);

		Connected.AcceptWrites = true;

		Connected.ReleaseDrain();

		await vi.waitFor(() => expect(Connected.Writes.length).toBe(2));

		expect(Connected.Writes.map(DecodeNotificationMethod)).toEqual([
			"one",

			"two",
		]);

		expect(Connected.EndCalled).toBe(true);

		Stream.Dispose();

		Transport.Dispose();
	});
});
