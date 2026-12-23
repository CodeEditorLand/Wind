/**
 * # Wind/Test/TransportCodec.test.ts: shared proto3 codec, gRPC framing and trailers gate.
 *
 * @module Test/TransportCodec
 *
 * ## Contract
 *
 * - `proto3 messages round-trip`: `GenericRequest`, `GenericResponse` (with
 *   and without `RPCError`), `GenericNotification`, `CancelOperationRequest`,
 *   `RPCError` and every `Envelope` arm survive encode -> decode with ids,
 *   method names, parameter/result bytes and `ChannelId` intact.
 * - `varints encode and decode 64-bit values`: small, large and negative
 *   (64-bit two's complement) values round-trip; a truncated varint throws
 *   `Codec:Decode:truncated_varint`.
 * - `frames carry flag and big-endian length`: `Frame` writes the 5-byte
 *   header, `Unframe`/`UnframeWithFlag` extract the message, incomplete input
 *   returns `undefined`, a non-message flag is rejected by `Unframe`, and
 *   `DrainFrames` splits message, gRPC-Web trailer and Connect end-stream
 *   frames while returning the unread rest.
 * - `gRPC-Web trailers and Connect end-stream round-trip`: status and
 *   percent-encoded message survive `EncodeGrpcWebTrailers` ->
 *   `DecodeGrpcWebTrailers`; `EncodeConnectEndStream` success/failure decode
 *   back with mapped Connect codes.
 * - `codec stays runtime-neutral`: the source imports no `node:*` module and
 *   does not reference `Buffer`.
 * - `generated transport manifest tables match their pinned counts`: the
 *   generated `Generated/Manifest.ts` tables are imported by this test and
 *   their row counts equal `ENTRY_COUNT` / `CHANNEL_COUNT` /
 *   `CLASSIFIED_COUNT` (no hardcoded numbers; the generator owns the pins).
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Tests the codec only; no live gRPC server or HTTP/2 connection.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
	ConnectCodeOf,
	DecodeCancelOperation,
	DecodeConnectEndStream,
	DecodeEnvelope,
	DecodeGenericNotification,
	DecodeGenericRequest,
	DecodeGenericResponse,
	DecodeGrpcMessage,
	DecodeGrpcWebTrailers,
	DecodeRPCError,
	DecodeVarint,
	DrainFrames,
	EncodeCancelOperation,
	EncodeConnectEndStream,
	EncodeEnvelope,
	EncodeEnvelopeRequest,
	EncodeGenericNotification,
	EncodeGenericRequest,
	EncodeGenericResponse,
	EncodeGrpcWebTrailers,
	EncodeRPCError,
	EncodeVarint,
	Frame,
	GrpcFrameFlag,
	GrpcStatus,
	GrpcStatusOfConnect,
	Unframe,
	UnframeWithFlag,
} from "../Source/Transport/Codec.js";

import {
	CHANNEL_COUNT,
	CHANNELS,
	CLASSIFIED,
	CLASSIFIED_COUNT,
	ENTRIES,
	ENTRY_COUNT,
} from "../Source/Transport/Generated/Manifest.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

describe("Wind shared proto3 codec", () => {
	it("proto3 messages round-trip", () => {
		const Request = EncodeGenericRequest({
			Method: "commands:execute",

			Parameter: Buffer.from('[{"title":"x"}]', "utf8"),

			RequestIdentifier: 7,
		});

		const DecodedRequest = DecodeGenericRequest(Request);

		expect(DecodedRequest.RequestIdentifier).toBe(7);

		expect(DecodedRequest.Method).toBe("commands:execute");

		expect(Buffer.from(DecodedRequest.Parameter).toString("utf8")).toBe(
			'[{"title":"x"}]',
		);

		const Success = DecodeGenericResponse(
			EncodeGenericResponse({
				RequestIdentifier: 9,

				Result: Buffer.from('{"ok":true}', "utf8"),
			}),
		);

		expect(Success.RequestIdentifier).toBe(9);

		expect(Success.Error).toBeUndefined();

		expect(Buffer.from(Success.Result).toString("utf8")).toBe(
			'{"ok":true}',
		);

		const Failure = DecodeGenericResponse(
			EncodeGenericResponse({
				Error: {
					Code: -32601,
					Data: Buffer.from("d", "utf8"),
					Message: "Method 'x' not found",
				},

				RequestIdentifier: 11,

				Result: new Uint8Array(0),
			}),
		);

		expect(Failure.Error?.Code).toBe(-32601);

		expect(Failure.Error?.Message).toBe("Method 'x' not found");

		expect(Buffer.from(Failure.Error!.Data).toString("utf8")).toBe("d");

		const Error = DecodeRPCError(
			EncodeRPCError({
				Code: 3,

				Data: Buffer.from("x", "utf8"),

				Message: "bad",
			}),
		);

		expect(Error).toEqual({
			Code: 3,

			Data: expect.any(Uint8Array),

			Message: "bad",
		});

		const Notification = DecodeGenericNotification(
			EncodeGenericNotification({
				Method: "sky://theme/change",

				Parameter: Buffer.from("{}", "utf8"),
			}),
		);

		expect(Notification.Method).toBe("sky://theme/change");

		expect(Buffer.from(Notification.Parameter).toString("utf8")).toBe("{}");

		const Cancel = DecodeCancelOperation(
			EncodeCancelOperation({ RequestIdentifierToCancel: 42 }),
		);

		expect(Cancel.RequestIdentifierToCancel).toBe(42);
	});

	it("envelopes carry one arm and ChannelId", () => {
		const Request = EncodeGenericRequest({
			Method: "m",

			Parameter: new Uint8Array(0),

			RequestIdentifier: 1,
		});

		const Envelope = EncodeEnvelopeRequest(Request, 5);

		const Decoded = DecodeEnvelope(Envelope);

		expect(Decoded.ChannelId).toBe(5);

		expect(Decoded.Request).toBeDefined();

		expect(Decoded.Response).toBeUndefined();

		expect(DecodeGenericRequest(Decoded.Request!).RequestIdentifier).toBe(
			1,
		);

		const Notification = EncodeGenericNotification({
			Method: "e",

			Parameter: new Uint8Array(0),
		});

		const NotificationEnvelope = DecodeEnvelope(
			EncodeEnvelope({ ChannelId: 2, Notification }),
		);

		expect(NotificationEnvelope.Notification).toBeDefined();

		expect(NotificationEnvelope.ChannelId).toBe(2);

		const Response = EncodeGenericResponse({
			RequestIdentifier: 3,

			Result: Buffer.from("{}", "utf8"),
		});

		const ResponseEnvelope = DecodeEnvelope(
			EncodeEnvelope({ ChannelId: 4, Response }),
		);

		expect(ResponseEnvelope.Response).toBeDefined();

		expect(
			DecodeGenericResponse(ResponseEnvelope.Response!).RequestIdentifier,
		).toBe(3);

		const CancelEnvelope = DecodeEnvelope(
			EncodeEnvelope({
				Cancel: EncodeCancelOperation({ RequestIdentifierToCancel: 8 }),

				ChannelId: 0,
			}),
		);

		expect(
			DecodeCancelOperation(CancelEnvelope.Cancel!)
				.RequestIdentifierToCancel,
		).toBe(8);
	});

	it("varints encode and decode 64-bit values", () => {
		for (const Value of [0, 1, 127, 128, 300, 2 ** 40, 2 ** 52]) {
			const [Decoded, Offset] = DecodeVarint(EncodeVarint(Value), 0);

			expect(Number(Decoded)).toBe(Value);

			expect(Offset).toBe(EncodeVarint(Value).length);
		}

		const [Negative] = DecodeVarint(EncodeVarint(-1), 0);

		expect(Negative).toBe(2n ** 64n - 1n);

		expect(() => DecodeVarint(Uint8Array.from([0x80]), 0)).toThrow(
			"Codec:Decode:truncated_varint",
		);
	});

	it("frames carry flag and big-endian length", () => {
		const Framed = Frame(Buffer.from("hello", "utf8"));

		expect(Array.from(Framed.subarray(0, 5))).toEqual([0, 0, 0, 0, 5]);

		expect(Buffer.from(Unframe(Framed)!).toString("utf8")).toBe("hello");

		expect(Unframe(Uint8Array.from([1, 0, 0]))).toBeUndefined();

		const WithFlag = UnframeWithFlag(
			Frame(Buffer.from("x", "utf8"), GrpcFrameFlag.Trailers),
		);

		expect(WithFlag?.Flag).toBe(GrpcFrameFlag.Trailers);

		expect(() =>
			Unframe(Frame(Buffer.from("x", "utf8"), GrpcFrameFlag.Trailers)),
		).toThrow("Codec:Frame:compressed_unsupported");

		const Trailers = EncodeGrpcWebTrailers(GrpcStatus.Ok);

		const End = EncodeConnectEndStream();

		const Drained = DrainFrames(
			Buffer.concat([
				Frame(Buffer.from("one", "utf8")),

				Frame(Buffer.from("two", "utf8")),

				Trailers,

				End,

				Buffer.from([0, 0, 0, 0, 9, 1]),
			]),
		);

		expect(
			Drained.Messages.map((Each) => Buffer.from(Each).toString("utf8")),
		).toEqual(["one", "two"]);

		expect(Drained.Trailers.length).toBe(1);

		expect(Drained.EndStream.length).toBe(1);

		expect(Drained.Rest.length).toBe(6);
	});

	it("gRPC-Web trailers and Connect end-stream round-trip", () => {
		const Trailers = DecodeGrpcWebTrailers(
			EncodeGrpcWebTrailers(GrpcStatus.Unavailable, "backend down %"),
		);

		expect(Trailers.Status).toBe(GrpcStatus.Unavailable);

		expect(Trailers.Message).toBe("backend down %");

		expect(DecodeGrpcMessage("a%20b")).toBe("a b");

		const Success = DecodeConnectEndStream(EncodeConnectEndStream());

		expect(Success.Error).toBeUndefined();

		const Failure = DecodeConnectEndStream(
			EncodeConnectEndStream({
				Code: ConnectCodeOf(GrpcStatus.NotFound),

				Message: "missing",
			}),
		);

		expect(Failure.Error?.Code).toBe("not_found");

		expect(Failure.Error?.Message).toBe("missing");

		expect(GrpcStatusOfConnect("not_found")).toBe(GrpcStatus.NotFound);

		expect(GrpcStatusOfConnect("unauthenticated")).toBe(
			GrpcStatus.Unauthenticated,
		);
	});

	it("codec stays runtime-neutral", () => {
		const Source = fs.readFileSync(
			path.join(Here, "..", "Source", "Transport", "Codec.ts"),

			"utf8",
		);

		expect(Source).not.toMatch(/from\s+["']node:/);

		expect(Source).not.toMatch(/Buffer\.|globalThis\.Buffer/);
	});

	it("generated transport manifest tables match their pinned counts", () => {
		expect(ENTRIES.length).toBe(ENTRY_COUNT);

		expect(CHANNELS.length).toBe(CHANNEL_COUNT);

		expect(CLASSIFIED.length).toBe(CLASSIFIED_COUNT);

		expect(new Set(ENTRIES.map((Each) => Each.ID)).size).toBe(
			ENTRIES.length,
		);

		expect(new Set(CHANNELS.map((Each) => Each.ID)).size).toBe(
			CHANNELS.length,
		);
	});
});
