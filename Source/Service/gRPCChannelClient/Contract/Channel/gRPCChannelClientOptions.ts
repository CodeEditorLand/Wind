/** Client construction options. */

import type gRPCTransport from "../Transport/gRPCTransport.js";

import type gRPCTransportStrategy from "../Transport/gRPCTransportStrategy.js";

export default interface Interface {

	/** Endpoint URL or `host:port`; defaults to `LAND_MOUNTAIN_GRPC` or `127.0.0.1:50051`. */
	readonly Endpoint?: string;

	/** Per-session auth token; defaults to `VINE_AUTH_TOKEN`. */
	readonly Token?: string;

	/** Force one strategy instead of runtime detection. */
	readonly Strategy?: gRPCTransportStrategy;

	/** Route shell (`Node` selects `NativeH2`; `Browser`/`Tauri` select `ConnectWeb`). */
	readonly Shell?: string;

	/** Optional per-connection id override (tests). */
	readonly ConnectionID?: string;

	/** Default unary call timeout in milliseconds. */
	readonly TimeoutMs?: number;

	/** Optional TLS CA path for an `https://` NativeH2 endpoint. */
	readonly CaPath?: string;

	/** Replace the low-level transport (tests). */
	readonly Transport?: gRPCTransport;
}
