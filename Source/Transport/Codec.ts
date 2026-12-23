/**
 * # Wind/Source/Transport/Codec.ts: the one proto3 wire codec and gRPC framing for every Land transport.
 *
 * @module Transport/Codec
 *
 * ## Contract
 *
 * - `EncodeVarint`/`DecodeVarint` implement unsigned proto3 varints up to 64
 *   bits using `BigInt`; negative int32 values encode as 64-bit two's
 *   complement (the proto3 int32 rule).
 * - `EncodeGenericRequest`/`DecodeGenericRequest`, `EncodeGenericResponse`/
 *   `DecodeGenericResponse`, `EncodeRPCError`/`DecodeRPCError`,
 *   `EncodeGenericNotification`/`DecodeGenericNotification`,
 *   `EncodeCancelOperation`/`DecodeCancelOperation` and `EncodeEnvelope`/
 *   `DecodeEnvelope` are the minimal proto3 codec for the messages of
 *   `Vine.proto` (`Vine.GenericRequest { RequestIdentifier, Method,
 *   Parameter }`, `GenericResponse { RequestIdentifier, Result, error }`,
 *   `RPCError { Code, Message, Data }`, `GenericNotification { Method,
 *   Parameter }`, `CancelOperationRequest { RequestIdentifierToCancel }`,
 *   `Envelope { notification=1, request=2, response=3, cancel=4, ChannelId=5 }`).
 *   Wire types 0 (varint) and 2 (length-delimited) only; any other wire type
 *   throws `Codec:Decode:wire:<n>`.
 * - Envelope arms carry the already-encoded nested message bytes (proto3
 *   embeds a length-delimited submessage); `EncodeEnvelopeResponse` is the
 *   convenience wrapper for the `response` arm plus `ChannelId`.
 * - `Frame(Bytes, Flag?)` wraps one message in the gRPC 5-byte header
 *   (`Flag` + big-endian uint32 length); `Unframe(Bytes)` extracts the first
 *   uncompressed message (`undefined` when incomplete, throws
 *   `Codec:Frame:compressed_unsupported` for a non-zero flag);
 *   `UnframeWithFlag(Bytes)` returns `{ Flag, Body }` for callers that must
 *   distinguish flags.
 * - `DrainFrames(Source)` splits every complete frame from a stream buffer
 *   into `Messages` (flag 0), `Trailers` (flag `0x80`, gRPC-Web trailers) and
 *   `EndStream` (flag `0x02`, Connect end-stream), returning the unread `Rest`.
 * - `GrpcFrameFlag` names the flags: `Message=0`, `EndStream=0x02`,
 *   `Trailers=0x80`.
 * - `EncodeGrpcWebTrailers(Status, Message?)` / `DecodeGrpcWebTrailers(Bytes)`
 *   build and parse the gRPC-Web trailer frame (`grpc-status`,
 *   percent-encoded `grpc-message`, CRLF headers); `DecodeGrpcMessage` decodes
 *   the percent-encoded `grpc-message` header value.
 * - `EncodeConnectEndStream(Error?)` / `DecodeConnectEndStream(Bytes)` build
 *   and parse the Connect end-stream frame (`{}` on success,
 *   `{ "error": { "code", "message", "details"? } }` on failure);
 *   `ConnectCodeOf(Status)` and `GrpcStatusOfConnect(Code)` map between gRPC
 *   numeric statuses and Connect's string codes.
 * - `GrpcStatus`, `GrpcStatusName` and `GrpcError` are the shared gRPC status
 *   vocabulary; `GrpcError` carries `Status` and `Message` and is the error
 *   type Cocoon's server and Wind's client both throw.
 * - `MUST` be runtime-neutral: no `node:*` import and no `Buffer` dependency;
 *   bytes are `Uint8Array` so the same codec runs in Node, Cocoon, workers,
 *   browsers and Tauri webviews.
 *
 * ## Limits
 *
 * - Covers only the generic renderer/extension-host messages above; the typed
 *   per-feature messages in `Vine.proto` are not encoded here.
 * - Unknown fields of wire types 0/2 are skipped; wire types 1/5 are rejected
 *   rather than skipped (the generic wire contract uses only 0/2).
 * - `DecodeVarint` does not accept a non-canonical 10-byte varint beyond 64
 *   bits; it throws `Codec:Decode:varint_too_long`.
 * - `DecodeGrpcWebTrailers` accepts either a framed trailer or the raw
 *   header text; header names are lowercased.
 *
 * Because: `Protocol/Relay`, `Protocol/Server`, `Service/GrpcChannelClient`
 * and the Sky bridge all speak the same `Vine.proto` wire; one codec keeps
 * their framing, varints and trailer parsing byte-identical.
 */

/** gRPC frame flags. */
export const GrpcFrameFlag = {
	/** Connect end-stream JSON frame. */
	EndStream: 0x02,

	/** A length-prefixed message frame. */
	Message: 0,

	/** gRPC-Web trailer frame. */
	Trailers: 0x80,
} as const;

/** gRPC status codes used across the wire. */
export const GrpcStatus = {
	Aborted: 10,

	AlreadyExists: 6,

	Canceled: 1,

	DataLoss: 15,

	DeadlineExceeded: 4,

	FailedPrecondition: 9,

	Internal: 13,

	InvalidArgument: 3,

	NotFound: 5,

	Ok: 0,

	OutOfRange: 11,

	PermissionDenied: 7,

	ResourceExhausted: 8,

	Unauthenticated: 16,

	Unavailable: 14,

	Unimplemented: 12,

	Unknown: 2,
} as const;

/** Human-readable name for each numeric gRPC status. */
export const GrpcStatusName: Readonly<Record<number, string>> = {
	0: "OK",

	1: "CANCELLED",

	10: "ABORTED",

	11: "OUT_OF_RANGE",

	12: "UNIMPLEMENTED",

	13: "INTERNAL",

	14: "UNAVAILABLE",

	15: "DATA_LOSS",

	16: "UNAUTHENTICATED",

	2: "UNKNOWN",

	3: "INVALID_ARGUMENT",

	4: "DEADLINE_EXCEEDED",

	5: "NOT_FOUND",

	6: "ALREADY_EXISTS",

	7: "PERMISSION_DENIED",

	8: "RESOURCE_EXHAUSTED",

	9: "FAILED_PRECONDITION",
};

/** Explicit gRPC error carrying a status code and message. */
export class GrpcError extends Error {
	/** Numeric gRPC status code. */
	readonly Status: number;

	constructor(Status: number, Message: string) {
		super(Message);

		this.name = "GrpcError";

		this.Status = Status;
	}
}

/** One `Vine.RPCError` payload. */
export interface RPCError {
	readonly Code: number;

	readonly Message: string;

	readonly Data: Uint8Array;
}

/** One `Vine.GenericRequest`. */
export interface GenericRequest {
	readonly RequestIdentifier: number;

	readonly Method: string;

	readonly Parameter: Uint8Array;
}

/** One `Vine.GenericResponse`. */
export interface GenericResponse {
	readonly RequestIdentifier: number;

	readonly Result: Uint8Array;

	readonly Error?: RPCError;
}

/** One `Vine.GenericNotification`. */
export interface GenericNotification {
	readonly Method: string;

	readonly Parameter: Uint8Array;
}

/** One `Vine.CancelOperationRequest`. */
export interface CancelOperationRequest {
	readonly RequestIdentifierToCancel: number;
}

/**
 * One `Vine.Envelope`: the active arm's already-encoded nested message bytes
 * and the per-connection `ChannelId` (0 when the sender has none).
 */
export interface Envelope {
	readonly Notification?: Uint8Array;

	readonly Request?: Uint8Array;

	readonly Response?: Uint8Array;

	readonly Cancel?: Uint8Array;

	readonly ChannelId: number;
}

const Encoder = new TextEncoder();

const Decoder = new TextDecoder();

/** Encode UTF-8 text. */
function EncodeText(Value: string): Uint8Array {
	return Encoder.encode(Value);
}

/** Decode UTF-8 text. */
function DecodeText(Value: Uint8Array): string {
	return Decoder.decode(Value);
}

/** Concatenate byte arrays into one new buffer. */
function Concat(Parts: readonly Uint8Array[]): Uint8Array {
	let Length = 0;

	for (const Part of Parts) Length += Part.length;

	const Out = new Uint8Array(Length);

	let Offset = 0;

	for (const Part of Parts) {
		Out.set(Part, Offset);

		Offset += Part.length;
	}

	return Out;
}

/** Encode one unsigned proto3 varint (negative numbers as 64-bit two's complement). */
export function EncodeVarint(Value: number | bigint): Uint8Array {
	const Bytes: number[] = [];

	let Remaining =
		typeof Value === "bigint" ? Value : BigInt(Math.trunc(Value));

	if (Remaining < 0n) Remaining = BigInt.asUintN(64, Remaining);

	do {
		let Byte = Number(Remaining & 0x7fn);

		Remaining >>= 7n;

		if (Remaining > 0n) Byte |= 0x80;

		Bytes.push(Byte);
	} while (Remaining > 0n);

	return Uint8Array.from(Bytes);
}

/** Decode one proto3 varint at `Offset`; returns `[value, nextOffset]`. */
export function DecodeVarint(
	Bytes: Uint8Array,

	Offset: number,
): [bigint, number] {
	let Result = 0n;

	let Shift = 0n;

	let Position = Offset;

	for (;;) {
		const Byte = Bytes[Position];

		if (Byte === undefined) {
			throw new Error("Codec:Decode:truncated_varint");
		}

		Position += 1;

		Result |= BigInt(Byte & 0x7f) << Shift;

		if ((Byte & 0x80) === 0) return [Result, Position];

		Shift += 7n;

		if (Shift > 63n) {
			throw new Error("Codec:Decode:varint_too_long");
		}
	}
}

/** Encode one length-delimited (wire type 2) field. */
function LengthField(Field: number, Value: Uint8Array): Uint8Array {
	return Concat([
		EncodeVarint((Field << 3) | 2),

		EncodeVarint(Value.length),

		Value,
	]);
}

/** Encode one varint (wire type 0) field. */
function VarintField(Field: number, Value: number | bigint): Uint8Array {
	return Concat([EncodeVarint((Field << 3) | 0), EncodeVarint(Value)]);
}

/** Visitor for one proto3 field walk. */
interface FieldVisitor {
	Varint(Field: number, Value: bigint): void;

	Bytes(Field: number, Value: Uint8Array): void;
}

/** Walk every field of a message, enforcing the wire types this codec supports. */
function WalkFields(Bytes: Uint8Array, Visitor: FieldVisitor): void {
	let Position = 0;

	while (Position < Bytes.length) {
		const [Tag, Next] = DecodeVarint(Bytes, Position);

		Position = Next;

		const Field = Number(Tag >> 3n);

		const Wire = Number(Tag & 7n);

		if (Wire === 0) {
			const [Value, After] = DecodeVarint(Bytes, Position);

			Position = After;

			Visitor.Varint(Field, Value);

			continue;
		}

		if (Wire !== 2) {
			throw new Error(`Codec:Decode:wire:${Wire}`);
		}

		const [Length, After] = DecodeVarint(Bytes, Position);

		Position = After;

		const End = Position + Number(Length);

		if (End > Bytes.length) {
			throw new Error("Codec:Decode:truncated_field");
		}

		const Value = Bytes.subarray(Position, End);

		Position = End;

		Visitor.Bytes(Field, Value);
	}
}

/** Encode `Vine.RPCError`. */
export function EncodeRPCError(Error: RPCError): Uint8Array {
	return Concat([
		VarintField(1, Error.Code),

		LengthField(2, EncodeText(Error.Message)),

		LengthField(3, Error.Data),
	]);
}

/** Decode `Vine.RPCError`. */
export function DecodeRPCError(Bytes: Uint8Array): RPCError {
	let Code = 0;

	let Message = "";

	let Data: Uint8Array = new Uint8Array(0);

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 2) Message = DecodeText(Value);
			else if (Field === 3) Data = Value.slice();
		},

		Varint(Field, Value) {
			if (Field === 1) Code = Number(BigInt.asIntN(32, Value));
		},
	});

	return { Code, Data, Message };
}

/** Encode `Vine.GenericRequest`. */
export function EncodeGenericRequest(Request: GenericRequest): Uint8Array {
	return Concat([
		VarintField(1, Request.RequestIdentifier),

		LengthField(2, EncodeText(Request.Method)),

		LengthField(3, Request.Parameter),
	]);
}

/** Decode `Vine.GenericRequest`. */
export function DecodeGenericRequest(Bytes: Uint8Array): GenericRequest {
	let RequestIdentifier = 0;

	let Method = "";

	let Parameter: Uint8Array = new Uint8Array(0);

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 2) Method = DecodeText(Value);
			else if (Field === 3) Parameter = Value.slice();
		},

		Varint(Field, Value) {
			if (Field === 1) RequestIdentifier = Number(Value);
		},
	});

	return { Method, Parameter, RequestIdentifier };
}

/** Encode `Vine.GenericResponse` (the optional error arm is written when supplied). */
export function EncodeGenericResponse(Response: GenericResponse): Uint8Array {
	const Parts: Uint8Array[] = [
		VarintField(1, Response.RequestIdentifier),

		LengthField(2, Response.Result),
	];

	if (Response.Error !== undefined) {
		Parts.push(LengthField(3, EncodeRPCError(Response.Error)));
	}

	return Concat(Parts);
}

/** Decode `Vine.GenericResponse`. */
export function DecodeGenericResponse(Bytes: Uint8Array): GenericResponse {
	let RequestIdentifier = 0;

	let Result: Uint8Array = new Uint8Array(0);

	let Remote: RPCError | undefined;

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 2) Result = Value.slice();
			else if (Field === 3) Remote = DecodeRPCError(Value);
		},

		Varint(Field, Value) {
			if (Field === 1) RequestIdentifier = Number(Value);
		},
	});

	return Remote === undefined
		? { RequestIdentifier, Result }
		: { Error: Remote, RequestIdentifier, Result };
}

/** Encode `Vine.GenericNotification`. */
export function EncodeGenericNotification(
	Notification: GenericNotification,
): Uint8Array {
	return Concat([
		LengthField(1, EncodeText(Notification.Method)),

		LengthField(2, Notification.Parameter),
	]);
}

/** Decode `Vine.GenericNotification`. */
export function DecodeGenericNotification(
	Bytes: Uint8Array,
): GenericNotification {
	let Method = "";

	let Parameter: Uint8Array = new Uint8Array(0);

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 1) Method = DecodeText(Value);
			else if (Field === 2) Parameter = Value.slice();
		},

		Varint() {},
	});

	return { Method, Parameter };
}

/** Encode `Vine.CancelOperationRequest`. */
export function EncodeCancelOperation(
	Request: CancelOperationRequest,
): Uint8Array {
	return VarintField(1, Request.RequestIdentifierToCancel);
}

/** Decode `Vine.CancelOperationRequest`. */
export function DecodeCancelOperation(
	Bytes: Uint8Array,
): CancelOperationRequest {
	let RequestIdentifierToCancel = 0;

	WalkFields(Bytes, {
		Bytes() {},

		Varint(Field, Value) {
			if (Field === 1) RequestIdentifierToCancel = Number(Value);
		},
	});

	return { RequestIdentifierToCancel };
}

/** Encode `Vine.Envelope` with exactly one payload arm (the first supplied). */
export function EncodeEnvelope(Message: Envelope): Uint8Array {
	const Parts: Uint8Array[] = [];

	if (Message.Notification !== undefined) {
		Parts.push(LengthField(1, Message.Notification));
	} else if (Message.Request !== undefined) {
		Parts.push(LengthField(2, Message.Request));
	} else if (Message.Response !== undefined) {
		Parts.push(LengthField(3, Message.Response));
	} else if (Message.Cancel !== undefined) {
		Parts.push(LengthField(4, Message.Cancel));
	}

	if (Message.ChannelId !== 0) {
		Parts.push(VarintField(5, Message.ChannelId));
	}

	return Concat(Parts);
}

/** Decode `Vine.Envelope` into its raw arm bytes and `ChannelId`. */
export function DecodeEnvelope(Bytes: Uint8Array): Envelope {
	let Notification: Uint8Array | undefined;

	let Request: Uint8Array | undefined;

	let Response: Uint8Array | undefined;

	let Cancel: Uint8Array | undefined;

	let ChannelId = 0;

	WalkFields(Bytes, {
		Bytes(Field, Value) {
			if (Field === 1) Notification = Value.slice();
			else if (Field === 2) Request = Value.slice();
			else if (Field === 3) Response = Value.slice();
			else if (Field === 4) Cancel = Value.slice();
		},

		Varint(Field, Value) {
			if (Field === 5) ChannelId = Number(Value);
		},
	});

	const Out: {
		Notification?: Uint8Array;

		Request?: Uint8Array;

		Response?: Uint8Array;

		Cancel?: Uint8Array;

		ChannelId: number;
	} = { ChannelId };

	if (Notification !== undefined) Out.Notification = Notification;

	if (Request !== undefined) Out.Request = Request;

	if (Response !== undefined) Out.Response = Response;

	if (Cancel !== undefined) Out.Cancel = Cancel;

	return Out;
}

/** Encode an `Envelope` carrying a `GenericResponse` (field 3) and `ChannelId`. */
export function EncodeEnvelopeResponse(
	Response: Uint8Array,

	ChannelId: number,
): Uint8Array {
	return EncodeEnvelope({ ChannelId, Response });
}

/** Encode an `Envelope` carrying a `GenericRequest` (field 2). */
export function EncodeEnvelopeRequest(
	Request: Uint8Array,

	ChannelId = 0,
): Uint8Array {
	return EncodeEnvelope({ ChannelId, Request });
}

/** Encode an `Envelope` carrying a `GenericNotification` (field 1). */
export function EncodeEnvelopeNotification(
	Notification: Uint8Array,

	ChannelId = 0,
): Uint8Array {
	return EncodeEnvelope({ ChannelId, Notification });
}

/** Encode an `Envelope` carrying a `CancelOperationRequest` (field 4). */
export function EncodeEnvelopeCancel(
	Cancel: Uint8Array,

	ChannelId = 0,
): Uint8Array {
	return EncodeEnvelope({ Cancel, ChannelId });
}

/** Wrap one message in the gRPC 5-byte length-prefixed frame. */
export function Frame(
	Bytes: Uint8Array,

	Flag: number = GrpcFrameFlag.Message,
): Uint8Array {
	const Out = new Uint8Array(5 + Bytes.length);

	Out[0] = Flag;

	new DataView(Out.buffer, Out.byteOffset, Out.byteLength).setUint32(
		1,

		Bytes.length,

		false,
	);

	Out.set(Bytes, 5);

	return Out;
}

/** One framed message with its flag, or `undefined` when the buffer is incomplete. */
export interface FramedMessage {
	readonly Flag: number;

	readonly Body: Uint8Array;
}

/** Extract the first frame (flag + body) from a gRPC frame stream. */
export function UnframeWithFlag(Bytes: Uint8Array): FramedMessage | undefined {
	if (Bytes.length < 5) return undefined;

	const Flag = Bytes[0]!;

	const Length = new DataView(
		Bytes.buffer,

		Bytes.byteOffset,

		Bytes.byteLength,
	).getUint32(1, false);

	if (Bytes.length < 5 + Length) return undefined;

	return { Body: Bytes.subarray(5, 5 + Length), Flag };
}

/** Extract the first uncompressed message from a gRPC frame stream. */
export function Unframe(Bytes: Uint8Array): Uint8Array | undefined {
	const Message = UnframeWithFlag(Bytes);

	if (Message === undefined) return undefined;

	if (Message.Flag !== GrpcFrameFlag.Message) {
		throw new Error("Codec:Frame:compressed_unsupported");
	}

	return Message.Body;
}

/** Frames drained from one stream buffer. */
export interface DrainedFrames {
	readonly Messages: Uint8Array[];

	readonly Trailers: Uint8Array[];

	readonly EndStream: Uint8Array[];

	readonly Rest: Uint8Array;
}

/** Split every complete frame from a stream buffer into messages, trailers and end-stream frames. */
export function DrainFrames(Source: Uint8Array): DrainedFrames {
	const Messages: Uint8Array[] = [];

	const Trailers: Uint8Array[] = [];

	const EndStream: Uint8Array[] = [];

	let Offset = 0;

	while (Source.length - Offset >= 5) {
		const View = new DataView(
			Source.buffer,

			Source.byteOffset + Offset,

			Source.byteLength - Offset,
		);

		const Flag = Source[Offset]!;

		const Length = View.getUint32(1, false);

		if (Source.length - Offset < 5 + Length) break;

		const Body = Source.subarray(Offset + 5, Offset + 5 + Length);

		if (Flag === GrpcFrameFlag.Message) Messages.push(Body);
		else if (Flag === GrpcFrameFlag.Trailers) Trailers.push(Body);
		else if (Flag === GrpcFrameFlag.EndStream) EndStream.push(Body);

		Offset += 5 + Length;
	}

	return {
		EndStream,

		Messages,

		Rest: Source.subarray(Offset),

		Trailers,
	};
}

/** Decode a percent-encoded `grpc-message` trailer value. */
export function DecodeGrpcMessage(Value: string | undefined): string {
	if (!Value) return "";

	try {
		return decodeURIComponent(Value);
	} catch {
		return Value;
	}
}

/** Parse gRPC-Web trailer header text (`key: value\r\n` lines) into a lowercase record. */
function ParseTrailerText(Text: string): Record<string, string> {
	const Out: Record<string, string> = {};

	for (const Line of Text.split(/\r?\n/)) {
		const Index = Line.indexOf(":");

		if (Index <= 0) continue;

		const Key = Line.slice(0, Index).trim().toLowerCase();

		const Value = Line.slice(Index + 1).trim();

		if (Key.length > 0) Out[Key] = Value;
	}

	return Out;
}

/** Build one gRPC-Web trailer frame carrying `grpc-status` and `grpc-message`. */
export function EncodeGrpcWebTrailers(
	Status: number,

	Message = "",
): Uint8Array {
	let Body = `grpc-status: ${Status}\r\n`;

	if (Message.length > 0) {
		Body += `grpc-message: ${encodeURIComponent(Message)}\r\n`;
	}

	return Frame(EncodeText(Body), GrpcFrameFlag.Trailers);
}

/** Decoded gRPC-Web trailer status. */
export interface GrpcWebTrailers {
	readonly Status: number;

	readonly Message: string;
}

/** Decode a gRPC-Web trailer frame (or its raw header text). */
export function DecodeGrpcWebTrailers(Bytes: Uint8Array): GrpcWebTrailers {
	let Body = Bytes;

	const FrameMessage = UnframeWithFlag(Bytes);

	if (
		FrameMessage !== undefined &&
		FrameMessage.Flag === GrpcFrameFlag.Trailers
	) {
		Body = FrameMessage.Body;
	}

	const Headers = ParseTrailerText(DecodeText(Body));

	const Status =
		Headers["grpc-status"] !== undefined
			? Number(Headers["grpc-status"])
			: GrpcStatus.Unknown;

	return {
		Message: DecodeGrpcMessage(Headers["grpc-message"]),

		Status: Number.isFinite(Status) ? Status : GrpcStatus.Unknown,
	};
}

/** One Connect end-stream error object. */
export interface ConnectStreamError {
	readonly Code: string;

	readonly Message: string;

	readonly Details?: readonly unknown[];
}

/** Decoded Connect end-stream frame. */
export interface ConnectEndStream {
	readonly Error?: ConnectStreamError;
}

/** Map a numeric gRPC status to its Connect error code string. */
export function ConnectCodeOf(Status: number): string {
	switch (Status) {
		case GrpcStatus.Canceled:
			return "canceled";

		case GrpcStatus.Unknown:
			return "unknown";

		case GrpcStatus.InvalidArgument:
			return "invalid_argument";

		case GrpcStatus.DeadlineExceeded:
			return "deadline_exceeded";

		case GrpcStatus.NotFound:
			return "not_found";

		case GrpcStatus.AlreadyExists:
			return "already_exists";

		case GrpcStatus.PermissionDenied:
			return "permission_denied";

		case GrpcStatus.ResourceExhausted:
			return "resource_exhausted";

		case GrpcStatus.FailedPrecondition:
			return "failed_precondition";

		case GrpcStatus.Aborted:
			return "aborted";

		case GrpcStatus.OutOfRange:
			return "out_of_range";

		case GrpcStatus.Unimplemented:
			return "unimplemented";

		case GrpcStatus.Internal:
			return "internal";

		case GrpcStatus.Unavailable:
			return "unavailable";

		case GrpcStatus.DataLoss:
			return "data_loss";

		case GrpcStatus.Unauthenticated:
			return "unauthenticated";

		default:
			return "unknown";
	}
}

/** Map a Connect error code string back to its numeric gRPC status. */
export function GrpcStatusOfConnect(Code: string): number {
	switch (Code) {
		case "canceled":
			return GrpcStatus.Canceled;

		case "invalid_argument":
			return GrpcStatus.InvalidArgument;

		case "deadline_exceeded":
			return GrpcStatus.DeadlineExceeded;

		case "not_found":
			return GrpcStatus.NotFound;

		case "already_exists":
			return GrpcStatus.AlreadyExists;

		case "permission_denied":
			return GrpcStatus.PermissionDenied;

		case "resource_exhausted":
			return GrpcStatus.ResourceExhausted;

		case "failed_precondition":
			return GrpcStatus.FailedPrecondition;

		case "aborted":
			return GrpcStatus.Aborted;

		case "out_of_range":
			return GrpcStatus.OutOfRange;

		case "unimplemented":
			return GrpcStatus.Unimplemented;

		case "internal":
			return GrpcStatus.Internal;

		case "unavailable":
			return GrpcStatus.Unavailable;

		case "data_loss":
			return GrpcStatus.DataLoss;

		case "unauthenticated":
			return GrpcStatus.Unauthenticated;

		default:
			return GrpcStatus.Unknown;
	}
}

/** Encode a Connect end-stream frame (`{}` on success, `{ error }` on failure). */
export function EncodeConnectEndStream(Error?: ConnectStreamError): Uint8Array {
	const Payload =
		Error === undefined
			? {}
			: {
					error: {
						code: Error.Code,

						details: Error.Details ?? [],

						message: Error.Message,
					},
				};

	return Frame(
		EncodeText(JSON.stringify(Payload)),

		GrpcFrameFlag.EndStream,
	);
}

/** Decode a Connect end-stream frame (or its raw JSON text). */
export function DecodeConnectEndStream(Bytes: Uint8Array): ConnectEndStream {
	let Body = Bytes;

	const FrameMessage = UnframeWithFlag(Bytes);

	if (
		FrameMessage !== undefined &&
		FrameMessage.Flag === GrpcFrameFlag.EndStream
	) {
		Body = FrameMessage.Body;
	}

	const Text = DecodeText(Body).trim();

	if (Text.length === 0) return {};

	const Parsed = JSON.parse(Text) as {
		error?: { code?: unknown; message?: unknown; details?: unknown };
	};

	if (Parsed?.error === undefined) return {};

	return {
		Error: {
			Code:
				typeof Parsed.error.code === "string"
					? Parsed.error.code
					: "unknown",

			Details: Array.isArray(Parsed.error.details)
				? (Parsed.error.details as unknown[])
				: [],

			Message:
				typeof Parsed.error.message === "string"
					? Parsed.error.message
					: "",
		},
	};
}
