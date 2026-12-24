/** A bidirectional stream returned by a transport. */

import type GrpcServerStream from "./GrpcServerStream.js";

export default interface Interface extends GrpcServerStream {
	Write(Message: Uint8Array): void;

	End(): void;
}
