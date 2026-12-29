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
 *   `Envelope { notification=1, request=2, response=3, cancel=4, ChannelID=5 }`).
 *   Wire types 0 (varint) and 2 (length-delimited) only; any other wire type
 *   throws `Codec:Decode:wire:<n>`.
 * - Envelope arms carry the already-encoded nested message bytes (proto3
 *   embeds a length-delimited submessage); `EncodeEnvelopeResponse` is the
 *   convenience wrapper for the `response` arm plus `ChannelID`.
 * - Every `Encode*` message encoder appends its fields to one growable
 *   `Writer` and copies the written bytes out once (`Support/Writer`); no
 *   intermediate per-field arrays or concatenation copies are allocated.
 * - `Frame(Bytes, Flag?)` wraps one message in the gRPC 5-byte header
 *   (`Flag` + big-endian uint32 length); `Unframe(Bytes)` extracts the first
 *   uncompressed message (`undefined` when incomplete, throws
 *   `Codec:Frame:compressed_unsupported` for a non-zero flag);
 *   `UnframeWithFlag(Bytes)` returns `{ Flag, Body }` for callers that must
 *   distinguish flags. Frame header lengths are read and written directly from
 *   the bytes without a `DataView` per frame.
 * - `DrainFrames(Source)` splits every complete frame from a stream buffer
 *   into `Messages` (flag 0), `Trailers` (flag `0x80`, gRPC-Web trailers) and
 *   `EndStream` (flag `0x02`, Connect end-stream), returning the unread `Rest`.
 * - `gRPCFrameFlag` names the flags: `Message=0`, `EndStream=0x02`,
 *   `Trailers=0x80`.
 * - `EncodegRPCWebTrailers(Status, Message?)` / `DecodegRPCWebTrailers(Bytes)`
 *   build and parse the gRPC-Web trailer frame (`grpc-status`,
 *   percent-encoded `grpc-message`, CRLF headers); `DecodegRPCMessage` decodes
 *   the percent-encoded `grpc-message` header value.
 * - `EncodeConnectEndStream(Error?)` / `DecodeConnectEndStream(Bytes)` build
 *   and parse the Connect end-stream frame (`{}` on success,
 *   `{ "error": { "code", "message", "details"? } }` on failure);
 *   `ConnectCodeOf(Status)` and `gRPCStatusOfConnect(Code)` map between gRPC
 *   numeric statuses and Connect's string codes.
 * - `gRPCStatus`, `gRPCStatusName` and `gRPCError` are the shared gRPC status
 *   vocabulary; `gRPCError` carries `Status` and `Message` and is the error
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
 * - `DecodegRPCWebTrailers` accepts either a framed trailer or the raw
 *   header text; header names are lowercased.
 *
 * Because: `Protocol/Relay`, `Protocol/Server`, `Service/gRPCChannelClient`
 * and the Sky bridge all speak the same `Vine.proto` wire; one codec keeps
 * their framing, varints and trailer parsing byte-identical.
 */

export * from "./Codec/Status.js";

export * from "./Codec/Varint.js";

export * from "./Codec/Message.js";

export * from "./Codec/Frame.js";

export * from "./Codec/gRPCWeb.js";

export * from "./Codec/Connect.js";
