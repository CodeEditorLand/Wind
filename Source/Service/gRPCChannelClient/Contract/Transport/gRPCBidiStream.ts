/**
 * A bidirectional stream returned by a transport.
 *
 * `Write` accepts one unframed `Vine.Envelope` message; the transport is the
 * single owner of gRPC framing (matching `Unary`/`Watch`), so the session
 * never pre-frames a request.
 *
 * `Write` throws a typed `gRPCError` (`ResourceExhausted`) when the transport's
 * bounded outbound queue is full; callers that must stay best-effort (cancel)
 * treat that refusal as non-fatal. Frames written while the stream is
 * connecting or draining stay FIFO.
 */

import type gRPCServerStream from "./gRPCServerStream.js";

export default interface Interface extends gRPCServerStream {
	Write(Message: Uint8Array): void;

	End(): void;
}
