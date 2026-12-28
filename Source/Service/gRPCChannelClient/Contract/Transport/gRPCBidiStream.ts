/** A bidirectional stream returned by a transport. */

import type gRPCServerStream from "./gRPCServerStream.js";

export default interface Interface extends gRPCServerStream {

	Write(Message: Uint8Array): void;

	End(): void;
}
