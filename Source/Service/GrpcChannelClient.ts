/**
 * # Wind/Source/Service/GrpcChannelClient.ts: Wind `IMainProcessService` over `Vine.RendererService`.
 *
 * @module Service/GrpcChannelClient
 *
 * ## Contract
 *
 * - `RendererServicePath` is `/Vine.RendererService`; the five gRPC paths are
 *   `/Call` (`GenericRequest` -> `GenericResponse`), `/Notify`
 *   (`GenericNotification` -> `Empty`), `/Cancel` (`CancelOperationRequest` ->
 *   `Empty`), `/OpenStream` (bidirectional `Envelope` stream) and `/Watch`
 *   (server-streaming `Envelope` notification subscription).
 * - `CreateGrpcChannelClient(Options)` builds one client with a strategy:
 *   `NativeH2` for Node/Server/Cocoon/worker-Node runtimes (dynamic
 *   `node:http2` session; unary Call/Notify/Cancel, bidirectional OpenStream,
 *   server-streaming Watch) and `ConnectWeb` for Browser/Tauri webviews
 *   (gRPC-Web `fetch`; unary Call/Notify/Cancel and server-streaming Watch
 *   with trailer frames; OpenStream falls back to unary Call + Watch). An
 *   explicit `Strategy` or `Shell` wins over runtime detection, and an
 *   explicit `Transport` replaces the default transport (tests).
 * - Endpoint/token/shell/CA resolution order: explicit `Options`, the
 *   renderer globals injected by Mountain (`__LAND_GRPC_ENDPOINT__`,
 *   `__LAND_GRPC_TOKEN__`, `__LAND_GRPC_SHELL__`, `__LAND_GRPC_CA__`), the
 *   `__LAND_HOST__` fields, then `process.env` (`LAND_MOUNTAIN_GRPC`,
 *   `VINE_AUTH_TOKEN`, `LAND_MOUNTAIN_GRPC_CA`) and the loopback default.
 * - `Call(Method, Params?, Options?)` sends `RendererService.Call` under a
 *   string `CorrelationID` mapped to a per-connection `u64 RequestIdentifier`
 *   (`IdentifierOf`/`CorrelationOf` expose the bijection); a cancellation from
 *   `Signal`, `Token` or `TimeoutMs` sends `RendererService.Cancel` for that
 *   identifier and rejects with `CancelledError`. `Notify` sends
 *   `RendererService.Notify`; `Cancel` sends `RendererService.Cancel` for a
 *   correlation id or numeric identifier.
 * - `OpenStream(Handlers?)` multiplexes `Envelope` Request/Notification/
 *   Cancel frames over one bidirectional stream and settles responses by
 *   `RequestIdentifier`; every outbound envelope carries the last server
 *   `ChannelId` observed on the stream (`0` before the first frame). On
 *   `ConnectWeb` (no bidirectional fetch) the session uses unary Call/Notify
 *   and a `Watch("*")` subscription for notifications.
 * - `Watch(Filter, Handler)` opens `RendererService.Watch` with the filter as
 *   the notification `Method` (`*`/empty = every channel) and delivers
 *   `{ Method, Payload, ChannelId }` for each `Envelope` notification frame.
 * - `getChannel(Name)` implements Wind's `IChannel`/`IMainProcessService` by
 *   delegating to one `TauriMainProcessService` constructed with
 *   `CreateGrpcMountainDispatch(this)`: stubs, tiers, route-prefix routing,
 *   file-system shaping and `listen` reshaping stay in the single channel
 *   bridge; `Call`/`Watch` carry the requests and events. `registerChannel`
 *   is a no-op and `dispose()` closes channels, streams, watches and the
 *   transport.
 * - `CreateGrpcMountainDispatch(Client)` adapts the client to the
 *   `MountainDispatch` seam (`Request` -> `Call`, `Notify` -> `Notify`,
 *   `Listen` -> `Watch`) so `TauriMainProcessService` can be constructed over
 *   gRPC without a second channel implementation.
 * - Per-connection channel ids: each client mints one `ConnectionId`
 *   (`wind-grpc-<salt>-<n>`) and each stream tracks the server-assigned
 *   `Envelope.ChannelId` it echoes on outbound frames.
 * - `MUST` keep the Tauri default unchanged: this module is only selected when
 *   `SelectTransport(Route).MainProcessService === "GrpcChannelClient"`
 *   (`Transport=VineGRPC|VineGRPCWeb`).
 *
 * ## Limits
 *
 * - `NativeH2` supports cleartext HTTP/2 and TLS (`https://`); TLS uses
 *   `CaPath` when supplied. Without `CaPath`, only loopback endpoints
 *   (`127.*`, `localhost`, `::1`) accept a self-signed certificate; a
 *   non-loopback `https://` endpoint without `CaPath` is refused before connect.
 * - `ConnectWeb` speaks gRPC-Web unary + server-streaming over `fetch`; it
 *   does not implement bidi `OpenStream` on the wire (the session fallback
 *   keeps the API shape) and cannot send HTTP/2 trailers, so trailer status
 *   comes from the gRPC-Web trailer frame.
 * - A `Call` error response (`GenericResponse.error`) rejects with
 *   `RendererRpcError` carrying the JSON-RPC `Code`, `Message` and `Data`; a
 *   non-zero transport status rejects with `GrpcError`.
 * - Watch has no automatic reconnect; a closed stream calls its end handler
 *   and stays closed until the caller subscribes again.
 * - No live Mountain/Vine server is exercised by this module; the transport
 *   seam is injectable for static tests.
 *
 * Because: the renderer needs one request/channel implementation that works
 * over native HTTP/2 and browser gRPC-Web while sharing correlation, cancel
 * and envelope routing with the Tauri invoke path.
 */

export * from "./GrpcChannelClient/Path.js";

export * from "./GrpcChannelClient/Contract.js";

export * from "./GrpcChannelClient/Error.js";

export * from "./GrpcChannelClient/Endpoint.js";

export * from "./GrpcChannelClient/Transport.js";

export * from "./GrpcChannelClient/Client.js";

export * from "./GrpcChannelClient/Dispatch.js";
