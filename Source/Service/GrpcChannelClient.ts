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

import type * as HTTP2 from "node:http2";

import {
	DecodeConnectEndStream,
	DecodeEnvelope,
	DecodeGenericNotification,
	DecodeGenericResponse,
	DecodeGrpcMessage,
	DecodeGrpcWebTrailers,
	DrainFrames,
	EncodeCancelOperation,
	EncodeEnvelopeCancel,
	EncodeEnvelopeNotification,
	EncodeEnvelopeRequest,
	EncodeGenericNotification,
	EncodeGenericRequest,
	Frame,
	GrpcError,
	GrpcStatus,
	GrpcStatusOfConnect,
	type GenericResponse,
	type RPCError,
} from "../Transport/Codec.js";

import type {
	MountainDispatch,
	MountainDispatchOptions,
	MountainDispatchSubscription,
} from "../Transport/MountainDispatch.js";

import {
	NextCorrelationID,
	RequestWithCancellation,
	type Cancellation,
	type CancellationTokenLike,
} from "./Correlation.js";

import { TauriMainProcessService } from "./TauriMainProcessService.js";

/** `Vine.RendererService` path prefix. */
export const RendererServicePath = "/Vine.RendererService";

/** gRPC path for `RendererService.Call`. */
export const RendererCallPath = `${RendererServicePath}/Call`;

/** gRPC path for `RendererService.Notify`. */
export const RendererNotifyPath = `${RendererServicePath}/Notify`;

/** gRPC path for `RendererService.Cancel`. */
export const RendererCancelPath = `${RendererServicePath}/Cancel`;

/** gRPC path for `RendererService.OpenStream`. */
export const RendererOpenStreamPath = `${RendererServicePath}/OpenStream`;

/** gRPC path for `RendererService.Watch`. */
export const RendererWatchPath = `${RendererServicePath}/Watch`;

/** Metadata header carrying the per-session Vine auth token. */
export const GrpcTokenHeader = "x-vine-auth-token";

/** The two renderer transport strategies. */
export type GrpcTransportStrategy = "NativeH2" | "ConnectWeb";

/** Options for one transport request. */
export interface GrpcRequestOptions {
	readonly Signal?: AbortSignal;

	readonly TimeoutMs?: number;
}

/** One unary reply: the message body plus the gRPC status. */
export interface GrpcUnaryResult {
	readonly Body: Uint8Array;

	readonly Status: number;

	readonly Message: string;
}

/** A server-streaming subscription returned by a transport. */
export interface GrpcServerStream {
	OnEnd(Handler: (Status: number, Message: string) => void): void;

	Dispose(): void;
}

/** A bidirectional stream returned by a transport. */
export interface GrpcBidiStream extends GrpcServerStream {
	Write(Message: Uint8Array): void;

	End(): void;
}

/** Low-level RendererService transport (native HTTP/2 or gRPC-Web). */
export interface GrpcTransport {
	readonly Strategy: GrpcTransportStrategy;

	Unary(
		Path: string,

		Message: Uint8Array,

		Options?: GrpcRequestOptions,
	): Promise<GrpcUnaryResult>;

	Watch(
		Path: string,

		Message: Uint8Array,

		Handler: (Message: Uint8Array) => void,

		Options?: GrpcRequestOptions,
	): GrpcServerStream;

	OpenStream?(
		Path: string,

		Handler: (Message: Uint8Array) => void,

		Options?: GrpcRequestOptions,
	): GrpcBidiStream;

	Dispose(): void;
}

/** Client construction options. */
export interface GrpcChannelClientOptions {
	/** Endpoint URL or `host:port`; defaults to `LAND_MOUNTAIN_GRPC` or `127.0.0.1:50051`. */
	readonly Endpoint?: string;

	/** Per-session auth token; defaults to `VINE_AUTH_TOKEN`. */
	readonly Token?: string;

	/** Force one strategy instead of runtime detection. */
	readonly Strategy?: GrpcTransportStrategy;

	/** Route shell (`Node` selects `NativeH2`; `Browser`/`Tauri` select `ConnectWeb`). */
	readonly Shell?: string;

	/** Optional per-connection id override (tests). */
	readonly ConnectionId?: string;

	/** Default unary call timeout in milliseconds. */
	readonly TimeoutMs?: number;

	/** Optional TLS CA path for an `https://` NativeH2 endpoint. */
	readonly CaPath?: string;

	/** Replace the low-level transport (tests). */
	readonly Transport?: GrpcTransport;
}

/** Options for one `Call`. */
export interface GrpcCallOptions extends Cancellation {
	/** Keep a caller-minted correlation id instead of minting a fresh one. */
	readonly CorrelationID?: string;
}

/** One watched event delivered by `Watch`. */
export interface GrpcWatchEvent {
	readonly Method: string;

	readonly Payload: unknown;

	readonly ChannelId: number;
}

/** A disposable watch subscription. */
export interface GrpcSubscription {
	dispose(): void;
}

/** Callbacks for an `OpenStream` session. */
export interface GrpcStreamHandlers {
	readonly OnNotification?: (
		Method: string,

		Payload: unknown,

		ChannelId: number,
	) => void;

	readonly OnResponse?: (Response: GenericResponse) => void;

	readonly OnError?: (Error: unknown) => void;
}

/** A multiplexed `RendererService.OpenStream` session. */
export interface GrpcStreamSession {
	/** Last server-assigned channel id observed on this stream (`0` before the first frame). */
	readonly ChannelId: number;

	Call<T>(
		Method: string,

		Params?: unknown,

		Options?: GrpcCallOptions,
	): Promise<T>;

	Notify(Method: string, Params?: unknown): Promise<void>;

	Cancel(CorrelationID: string): void;

	Dispose(): void;
}

/** Structural VS Code `Event` shape. */
export interface GrpcChannelEvent<T> {
	(Listener: (Event: T) => void): { dispose(): void };
}

/** Structural Wind `IChannel` shape. */
export interface GrpcChannel {
	call<T>(
		Command: string,

		Argument?: unknown,

		CancellationToken?: unknown,
	): Promise<T>;

	listen<T>(Event: string, Argument?: unknown): GrpcChannelEvent<T>;
}

/** Wind `IMainProcessService` over `Vine.RendererService`. */
export interface GrpcChannelClient {
	readonly Strategy: GrpcTransportStrategy;

	readonly Endpoint: string;

	readonly ConnectionId: string;

	Call<T>(
		Method: string,

		Params?: unknown,

		Options?: GrpcCallOptions,
	): Promise<T>;

	Notify(Method: string, Params?: unknown): Promise<void>;

	Cancel(CorrelationIDOrIdentifier: string | number): Promise<void>;

	OpenStream(Handlers?: GrpcStreamHandlers): GrpcStreamSession;

	Watch(
		Filter: string,

		Handler: (Event: GrpcWatchEvent) => void,
	): GrpcSubscription;

	IdentifierOf(CorrelationID: string): number | undefined;

	CorrelationOf(Identifier: number): string | undefined;

	getChannel(ChannelName: string): GrpcChannel;

	registerChannel(ChannelName: string, Channel: unknown): void;

	dispose(): void;
}

/** Error carrying a `GenericResponse.error` payload. */
export class RendererRpcError extends Error {
	/** JSON-RPC code from `RPCError.Code`. */
	readonly Code: number;

	/** JSON-serialized error data. */
	readonly Data: Uint8Array;

	constructor(Error: RPCError) {
		super(`Renderer:Remote:${Error.Code}:${Error.Message}`);

		this.name = "RendererRpcError";

		this.Code = Error.Code;

		this.Data = Error.Data;
	}
}

const Encoder = new TextEncoder();

const Decoder = new TextDecoder();

/** Encode one JSON parameter payload (`undefined` becomes `null`). */
function EncodeJson(Value: unknown): Uint8Array {
	const Text = Value === undefined ? "null" : JSON.stringify(Value);

	return Encoder.encode(Text ?? "null");
}

/** Decode one JSON payload (`""` and `"null"` become `undefined`). */
function DecodeJson<T>(Bytes: Uint8Array): T {
	const Text = Decoder.decode(Bytes).trim();

	if (Text.length === 0 || Text === "null") return undefined as T;

	return JSON.parse(Text) as T;
}

/** Decode one JSON payload preserving `null`. */
function DecodeJsonValue(Bytes: Uint8Array): unknown {
	const Text = Decoder.decode(Bytes).trim();

	if (Text.length === 0) return undefined;

	return JSON.parse(Text);
}

/** Concatenate two byte arrays. */
function ConcatBytes(A: Uint8Array, B: Uint8Array): Uint8Array {
	const Out = new Uint8Array(A.length + B.length);

	Out.set(A, 0);

	Out.set(B, A.length);

	return Out;
}

/** Read one environment value without assuming `process` exists. */
function EnvValue(Key: string): string | undefined {
	try {
		const Value = (
			globalThis as {
				process?: { env?: Record<string, string | undefined> };
			}
		).process?.env?.[Key]?.trim();

		return Value && Value.length > 0 ? Value : undefined;
	} catch {
		return undefined;
	}
}

/** Read one renderer-injected global string (`window.__LAND_GRPC_*`). */
function InjectedValue(Key: string): string | undefined {
	try {
		const Value = (
			globalThis as unknown as Record<string, unknown>
		)[Key];

		return typeof Value === "string" && Value.trim().length > 0
			? Value.trim()
			: undefined;
	} catch {
		return undefined;
	}
}

/** Read a host-object gRPC field (`globalThis.__LAND_HOST__`). */
function HostGrpcValue(Key: string): string | undefined {
	try {
		const Host = (
			globalThis as unknown as {
				__LAND_HOST__?: Record<string, unknown>;
			}
		).__LAND_HOST__;

		const Value = Host?.[Key];

		return typeof Value === "string" && Value.trim().length > 0
			? Value.trim()
			: undefined;
	} catch {
		return undefined;
	}
}

/** Resolve the RendererService endpoint (`http(s)://host:port`). */
export function GrpcEndpoint(): string {
	const Full =
		InjectedValue("__LAND_GRPC_ENDPOINT__") ??
		HostGrpcValue("GrpcEndpoint") ??
		EnvValue("LAND_MOUNTAIN_GRPC");

	if (Full) {
		const Normalized = /^https?:\/\//.test(Full) ? Full : `http://${Full}`;

		return Normalized.replace(/\/$/, "");
	}

	const Host = EnvValue("MOUNTAIN_GRPC_HOST") ?? "127.0.0.1";

	const Port = EnvValue("MOUNTAIN_GRPC_PORT") ?? "50051";

	const Formatted =
		Host.includes(":") && !Host.startsWith("[") ? `[${Host}]` : Host;

	return `http://${Formatted}:${Port}`;
}

/** Whether one gRPC endpoint host is loopback (`127.*`, `localhost`, `::1`). */
export function IsLoopbackGrpcHost(Host: string): boolean {
	const Bare = Host.replace(/^\[|\]$/g, "").toLowerCase();

	return (
		Bare === "localhost" ||
		Bare === "::1" ||
		Bare === "127.0.0.1" ||
		Bare.startsWith("127.")
	);
}

/** Whether one gRPC endpoint is loopback (the only case without `CaPath`). */
export function IsLoopbackGrpcEndpoint(Endpoint: string | URL): boolean {
	try {
		const Url =
			typeof Endpoint === "string" ? new URL(Endpoint) : Endpoint;

		return IsLoopbackGrpcHost(Url.hostname);
	} catch {
		return false;
	}
}

/** Resolve the renderer transport strategy from an explicit shell or the runtime. */
export function ResolveGrpcStrategy(Shell?: string): GrpcTransportStrategy {
	if (Shell !== undefined)
		return Shell === "Node" ? "NativeH2" : "ConnectWeb";

	const Process = (
		globalThis as { process?: { versions?: { node?: string } } }
	).process;

	return typeof Process?.versions?.node === "string"
		? "NativeH2"
		: "ConnectWeb";
}

let ConnectionCounter = 0;

const ConnectionSalt = ((): string => {
	try {
		const Bytes = new Uint8Array(4);

		crypto.getRandomValues(Bytes);

		return Array.from(Bytes, (B) => B.toString(16).padStart(2, "0")).join(
			"",
		);
	} catch {
		return Math.random().toString(16).slice(2, 10);
	}
})();

/** Mint one per-connection channel id. */
export function NextGrpcConnectionID(): string {
	ConnectionCounter += 1;

	return `wind-grpc-${ConnectionSalt}-${ConnectionCounter}`;
}

/** Build one abort signal from an optional caller signal and timeout. */
function RequestSignal(Options: GrpcRequestOptions = {}): {
	Signal: AbortSignal | undefined;

	Cleanup: () => void;
} {
	const Caller = Options.Signal;

	const TimeoutMs = Options.TimeoutMs;

	const HasTimeout = typeof TimeoutMs === "number" && TimeoutMs > 0;

	if (Caller === undefined && !HasTimeout) {
		return { Cleanup: () => {}, Signal: undefined };
	}

	const Controller = new AbortController();

	const OnAbort = (): void => Controller.abort();

	if (Caller) {
		if (Caller.aborted) Controller.abort();
		else Caller.addEventListener("abort", OnAbort, { once: true });
	}

	const Timer = HasTimeout
		? setTimeout(() => Controller.abort(), TimeoutMs)
		: undefined;

	return {
		Cleanup: () => {
			if (Caller) Caller.removeEventListener("abort", OnAbort);

			if (Timer !== undefined) clearTimeout(Timer);
		},

		Signal: Controller.signal,
	};
}

// ============================================================================
// Native HTTP/2 transport (Node/Server/Cocoon/worker-Node)
// ============================================================================

/** Build the native `node:http2` transport (the dynamic import keeps browser bundles clean). */
export function CreateNativeH2Transport(
	Endpoint: string,

	Token?: string,

	CaPath?: string,
): GrpcTransport {
	let Session: HTTP2.ClientHttp2Session | undefined;

	let SessionPromise: Promise<HTTP2.ClientHttp2Session> | undefined;

	let Disposed = false;

	const Headers = (Path: string): Record<string, string> => {
		const Out: Record<string, string> = {
			":method": "POST",

			":path": Path,

			"content-type": "application/grpc",

			te: "trailers",
		};

		if (Token) Out[GrpcTokenHeader] = Token;

		return Out;
	};

	const Connect = async (): Promise<HTTP2.ClientHttp2Session> => {
		if (Disposed) {
			throw new GrpcError(
				GrpcStatus.Unavailable,

				"GrpcChannelClient:disposed",
			);
		}

		if (Session && !Session.closed && !Session.destroyed) return Session;

		const Http2 = await import("node:http2");

		const Url = new URL(Endpoint);

		let Options: HTTP2.SecureClientSessionOptions | undefined;

		if (Url.protocol === "https:") {
			let Ca: Buffer | undefined;

			if (CaPath) {
				const Fs = await import("node:fs");

				Ca = Fs.readFileSync(CaPath);
			}

			if (Ca) {
				Options = { ca: Ca, rejectUnauthorized: true };
			} else if (IsLoopbackGrpcEndpoint(Url)) {
				Options = { rejectUnauthorized: false };
			} else {
				throw new GrpcError(
					GrpcStatus.Unavailable,

					"GrpcChannelClient:NativeH2:TLS:CaPath required for a non-loopback https endpoint",
				);
			}
		}

		const Connected = await new Promise<HTTP2.ClientHttp2Session>(
			(Resolve, Reject) => {
				const Client = Http2.connect(Url.origin, Options);

				Client.once("connect", () => Resolve(Client));

				Client.once("error", (Failure: Error) => {
					try {
						Client.destroy();
					} catch {}

					Reject(
						new GrpcError(
							GrpcStatus.Unavailable,

							`GrpcChannelClient:Connect:${Failure.message}`,
						),
					);
				});
			},
		);

		Connected.on("error", () => {});

		Connected.on("close", () => {
			if (Session === Connected) {
				Session = undefined;

				SessionPromise = undefined;
			}
		});

		Session = Connected;

		return Connected;
	};

	const GetSession = (): Promise<HTTP2.ClientHttp2Session> => {
		if (!SessionPromise) {
			SessionPromise = Connect().catch((Failure: unknown) => {
				SessionPromise = undefined;

				throw Failure;
			});
		}

		return SessionPromise;
	};

	const Unary = (
		Path: string,

		Message: Uint8Array,

		Options: GrpcRequestOptions = {},
	): Promise<GrpcUnaryResult> =>
		new Promise<GrpcUnaryResult>((Resolve, Reject) => {
			let Settled = false;

			const { Signal, Cleanup } = RequestSignal(Options);

			const Fail = (Failure: Error): void => {
				if (Settled) return;

				Settled = true;

				Cleanup();

				Reject(Failure);
			};

			GetSession()
				.then((Client) => {
					if (Settled) return;

					const Chunks: Buffer[] = [];

					let Status = "0";

					let StatusMessage = "";

					const ReadStatus = (Source: Record<string, any>): void => {
						if (Source["grpc-status"] !== undefined) {
							Status = String(Source["grpc-status"]);
						}

						if (Source["grpc-message"] !== undefined) {
							StatusMessage = String(Source["grpc-message"]);
						}
					};

					const Request = Client.request(Headers(Path));

					const OnAbort = (): void => {
						try {
							Request.close();
						} catch {}

						Fail(
							new GrpcError(
								GrpcStatus.Canceled,

								"GrpcChannelClient:aborted",
							),
						);
					};

					if (Signal) {
						if (Signal.aborted) {
							OnAbort();

							return;
						}

						Signal.addEventListener("abort", OnAbort, {
							once: true,
						});
					}

					Request.on("response", (ResponseHeaders) => {
						ReadStatus(ResponseHeaders as Record<string, any>);
					});

					Request.on("data", (Chunk: Buffer | string) => {
						Chunks.push(Buffer.from(Chunk));
					});

					Request.on("trailers", (Trailers) => {
						ReadStatus(Trailers as Record<string, any>);
					});

					Request.on("error", (Failure: Error) => {
						Fail(
							new GrpcError(
								GrpcStatus.Unavailable,

								`GrpcChannelClient:Stream:${Failure.message}`,
							),
						);
					});

					Request.on("end", () => {
						if (Settled) return;

						Settled = true;

						Cleanup();

						const Numeric = Number(Status);

						const Text = DecodeGrpcMessage(StatusMessage);

						if (Numeric !== GrpcStatus.Ok) {
							Resolve({
								Body: new Uint8Array(0),

								Message: Text || "unknown",

								Status: Numeric,
							});

							return;
						}

						const Drained = DrainFrames(
							Buffer.concat(Chunks) as unknown as Uint8Array,
						);

						Resolve({
							Body: Drained.Messages[0] ?? new Uint8Array(0),

							Message: Text,

							Status: Numeric,
						});
					});

					Request.end(Frame(Message));
				})
				.catch(Fail);
		});

	const Watch = (
		Path: string,

		Message: Uint8Array,

		Handler: (Message: Uint8Array) => void,

		Options: GrpcRequestOptions = {},
	): GrpcServerStream => {
		let Request: HTTP2.ClientHttp2Stream | undefined;

		let EndHandler: ((Status: number, Message: string) => void) | undefined;

		let EndInfo: { Status: number; Message: string } | undefined;

		let Finished = false;

		let Closed = false;

		const Finish = (Status: number, Message: string): void => {
			if (Finished) return;

			Finished = true;

			EndInfo = { Message, Status };

			EndHandler?.(Status, Message);
		};

		const { Signal, Cleanup } = RequestSignal(Options);

		GetSession()
			.then((Client) => {
				if (Closed) return;

				let Pending: Uint8Array = new Uint8Array(0);

				let Status = "0";

				let StatusMessage = "";

				const ReadStatus = (Source: Record<string, any>): void => {
					if (Source["grpc-status"] !== undefined) {
						Status = String(Source["grpc-status"]);
					}

					if (Source["grpc-message"] !== undefined) {
						StatusMessage = String(Source["grpc-message"]);
					}
				};

				const Stream = Client.request(Headers(Path));

				Request = Stream;

				const OnAbort = (): void => {
					try {
						Stream.close();
					} catch {}

					Finish(GrpcStatus.Canceled, "aborted");
				};

				if (Signal) {
					if (Signal.aborted) {
						OnAbort();

						return;
					}

					Signal.addEventListener("abort", OnAbort, { once: true });
				}

				Stream.on("response", (ResponseHeaders) => {
					ReadStatus(ResponseHeaders as Record<string, any>);
				});

				Stream.on("data", (Chunk: Buffer | string) => {
					Pending = ConcatBytes(Pending, Buffer.from(Chunk));

					let Drained: ReturnType<typeof DrainFrames>;

					try {
						Drained = DrainFrames(Pending);
					} catch {
						Finish(GrpcStatus.Internal, "frame-decode-failed");

						return;
					}

					Pending = Drained.Rest;

					for (const Item of Drained.Messages) Handler(Item);
				});

				Stream.on("trailers", (Trailers) => {
					ReadStatus(Trailers as Record<string, any>);
				});

				Stream.on("error", (Failure: Error) => {
					Finish(
						GrpcStatus.Unavailable,

						`GrpcChannelClient:Stream:${Failure.message}`,
					);
				});

				Stream.on("end", () => {
					Cleanup();

					Finish(Number(Status), DecodeGrpcMessage(StatusMessage));
				});

				Stream.end(Frame(Message));
			})
			.catch((Failure: unknown) => {
				Finish(
					GrpcStatus.Unavailable,

					Failure instanceof Error
						? Failure.message
						: String(Failure),
				);
			});

		return {
			Dispose: () => {
				Closed = true;

				Cleanup();

				try {
					Request?.close();
				} catch {}
			},

			OnEnd: (Handler) => {
				EndHandler = Handler;

				if (EndInfo) Handler(EndInfo.Status, EndInfo.Message);
			},
		};
	};

	const OpenStream = (
		Path: string,

		Handler: (Message: Uint8Array) => void,

		Options: GrpcRequestOptions = {},
	): GrpcBidiStream => {
		let Request: HTTP2.ClientHttp2Stream | undefined;

		let EndHandler: ((Status: number, Message: string) => void) | undefined;

		let EndInfo: { Status: number; Message: string } | undefined;

		let Finished = false;

		let Closed = false;

		let EndRequested = false;

		const Queue: Uint8Array[] = [];

		const Finish = (Status: number, Message: string): void => {
			if (Finished) return;

			Finished = true;

			EndInfo = { Message, Status };

			EndHandler?.(Status, Message);
		};

		const { Signal, Cleanup } = RequestSignal(Options);

		GetSession()
			.then((Client) => {
				if (Closed) return;

				let Pending: Uint8Array = new Uint8Array(0);

				let Status = "0";

				let StatusMessage = "";

				const ReadStatus = (Source: Record<string, any>): void => {
					if (Source["grpc-status"] !== undefined) {
						Status = String(Source["grpc-status"]);
					}

					if (Source["grpc-message"] !== undefined) {
						StatusMessage = String(Source["grpc-message"]);
					}
				};

				const Stream = Client.request(Headers(Path));

				Request = Stream;

				const OnAbort = (): void => {
					try {
						Stream.close();
					} catch {}

					Finish(GrpcStatus.Canceled, "aborted");
				};

				if (Signal) {
					if (Signal.aborted) {
						OnAbort();

						return;
					}

					Signal.addEventListener("abort", OnAbort, { once: true });
				}

				Stream.on("response", (ResponseHeaders) => {
					ReadStatus(ResponseHeaders as Record<string, any>);
				});

				Stream.on("data", (Chunk: Buffer | string) => {
					Pending = ConcatBytes(Pending, Buffer.from(Chunk));

					let Drained: ReturnType<typeof DrainFrames>;

					try {
						Drained = DrainFrames(Pending);
					} catch {
						Finish(GrpcStatus.Internal, "frame-decode-failed");

						return;
					}

					Pending = Drained.Rest;

					for (const Item of Drained.Messages) Handler(Item);
				});

				Stream.on("trailers", (Trailers) => {
					ReadStatus(Trailers as Record<string, any>);
				});

				Stream.on("error", (Failure: Error) => {
					Finish(
						GrpcStatus.Unavailable,

						`GrpcChannelClient:Stream:${Failure.message}`,
					);
				});

				Stream.on("end", () => {
					Cleanup();

					Finish(Number(Status), DecodeGrpcMessage(StatusMessage));
				});

				for (const Queued of Queue.splice(0)) {
					Stream.write(Frame(Queued));
				}

				if (EndRequested) Stream.end();
			})
			.catch((Failure: unknown) => {
				Finish(
					GrpcStatus.Unavailable,

					Failure instanceof Error
						? Failure.message
						: String(Failure),
				);
			});

		return {
			Dispose: () => {
				Closed = true;

				Cleanup();

				try {
					Request?.close();
				} catch {}
			},

			End: () => {
				EndRequested = true;

				try {
					Request?.end();
				} catch {}
			},

			OnEnd: (Handler) => {
				EndHandler = Handler;

				if (EndInfo) Handler(EndInfo.Status, EndInfo.Message);
			},

			Write: (Message: Uint8Array) => {
				if (Closed) return;

				if (Request) {
					try {
						Request.write(Frame(Message));
					} catch {}
				} else {
					Queue.push(Message);
				}
			},
		};
	};

	return {
		Dispose: () => {
			Disposed = true;

			try {
				Session?.destroy();
			} catch {}

			Session = undefined;

			SessionPromise = undefined;
		},

		OpenStream,

		Strategy: "NativeH2",

		Unary,

		Watch,
	};
}

// ============================================================================
// gRPC-Web transport (Browser/Tauri webview)
// ============================================================================

/** Decode a response's gRPC-Web / Connect trailers into one status. */
function StatusFromFrames(
	Frames: ReturnType<typeof DrainFrames>,

	Response: Response,
): { Status: number; Message: string } {
	if (Frames.Trailers.length > 0) {
		return DecodeGrpcWebTrailers(
			Frames.Trailers[Frames.Trailers.length - 1]!,
		);
	}

	if (Frames.EndStream.length > 0) {
		const End = DecodeConnectEndStream(
			Frames.EndStream[Frames.EndStream.length - 1]!,
		);

		return End.Error === undefined
			? { Message: "", Status: GrpcStatus.Ok }
			: {
					Message: End.Error.Message,

					Status: GrpcStatusOfConnect(End.Error.Code),
				};
	}

	const Header = Response.headers.get("grpc-status");

	if (Header !== null) {
		return {
			Message: DecodeGrpcMessage(
				Response.headers.get("grpc-message") ?? "",
			),

			Status: Number(Header),
		};
	}

	if (Response.ok) return { Message: "", Status: GrpcStatus.Ok };

	if (Response.status === 401 || Response.status === 403) {
		return {
			Message: `HTTP ${Response.status}`,

			Status: GrpcStatus.Unauthenticated,
		};
	}

	return {
		Message: `HTTP ${Response.status}`,

		Status: GrpcStatus.Unavailable,
	};
}

/** Build the browser gRPC-Web transport over `fetch`. */
export function CreateConnectWebTransport(
	Endpoint: string,

	Token?: string,
): GrpcTransport {
	const Url = (Path: string): string =>
		`${Endpoint.replace(/\/$/, "")}${Path}`;

	const Headers = (): Record<string, string> => {
		const Out: Record<string, string> = {
			"content-type": "application/grpc-web+proto",

			"x-grpc-web": "1",

			"x-user-agent": "land-wind/1",
		};

		if (Token) Out[GrpcTokenHeader] = Token;

		return Out;
	};

	const Unary = async (
		Path: string,

		Message: Uint8Array,

		Options: GrpcRequestOptions = {},
	): Promise<GrpcUnaryResult> => {
		const { Signal, Cleanup } = RequestSignal(Options);

		const Init: RequestInit = {
			body: Frame(Message) as unknown as BodyInit,

			headers: Headers(),

			method: "POST",
		};

		if (Signal) Init.signal = Signal;

		try {
			const Response = await fetch(Url(Path), Init);

			const Bytes = new Uint8Array(await Response.arrayBuffer());

			const Frames = DrainFrames(Bytes);

			const Trailer = StatusFromFrames(Frames, Response);

			return {
				Body: Frames.Messages[0] ?? new Uint8Array(0),

				Message: Trailer.Message,

				Status: Trailer.Status,
			};
		} catch (Failure: unknown) {
			if (Failure instanceof Error && Failure.name === "AbortError") {
				throw new GrpcError(
					GrpcStatus.Canceled,

					"GrpcChannelClient:aborted",
				);
			}

			throw new GrpcError(
				GrpcStatus.Unavailable,

				`GrpcChannelClient:ConnectWeb:${Failure instanceof Error ? Failure.message : String(Failure)}`,
			);
		} finally {
			Cleanup();
		}
	};

	const Watch = (
		Path: string,

		Message: Uint8Array,

		Handler: (Message: Uint8Array) => void,

		Options: GrpcRequestOptions = {},
	): GrpcServerStream => {
		const Controller = new AbortController();

		let EndHandler: ((Status: number, Message: string) => void) | undefined;

		let EndInfo: { Status: number; Message: string } | undefined;

		let Finished = false;

		let Closed = false;

		const Finish = (Status: number, Message: string): void => {
			if (Finished) return;

			Finished = true;

			EndInfo = { Message, Status };

			EndHandler?.(Status, Message);
		};

		const { Signal, Cleanup } = RequestSignal(Options);

		const OnCallerAbort = (): void => Controller.abort();

		if (Signal) {
			if (Signal.aborted) Controller.abort();
			else
				Signal.addEventListener("abort", OnCallerAbort, { once: true });
		}

		const Init: RequestInit = {
			body: Frame(Message) as unknown as BodyInit,

			headers: Headers(),

			method: "POST",

			signal: Controller.signal,
		};

		fetch(Url(Path), Init)
			.then(
				async (
					Response,
				): Promise<{ Status: number; Message: string }> => {
					const Body = Response.body;

					let Trailer:
						{ Status: number; Message: string } | undefined;

					if (!Body) {
						const Bytes = new Uint8Array(
							await Response.arrayBuffer(),
						);

						const Frames = DrainFrames(Bytes);

						for (const Item of Frames.Messages) Handler(Item);

						Trailer = StatusFromFrames(Frames, Response);

						return Trailer;
					}

					const Reader = Body.getReader();

					let Pending: Uint8Array = new Uint8Array(0);

					let LastTrailer:
						{ Status: number; Message: string } | undefined;

					for (;;) {
						const { done, value } = await Reader.read();

						if (done) break;

						if (value) {
							Pending = ConcatBytes(Pending, value);
						}

						const Frames = DrainFrames(Pending);

						Pending = Frames.Rest;

						for (const Item of Frames.Messages) Handler(Item);

						if (Frames.Trailers.length > 0) {
							LastTrailer = DecodeGrpcWebTrailers(
								Frames.Trailers[Frames.Trailers.length - 1]!,
							);
						}

						if (Frames.EndStream.length > 0) {
							const End = DecodeConnectEndStream(
								Frames.EndStream[Frames.EndStream.length - 1]!,
							);

							LastTrailer =
								End.Error === undefined
									? { Message: "", Status: GrpcStatus.Ok }
									: {
											Message: End.Error.Message,

											Status: GrpcStatusOfConnect(
												End.Error.Code,
											),
										};
						}
					}

					Trailer =
						LastTrailer ??
						StatusFromFrames(
							{
								EndStream: [],
								Messages: [],
								Rest: new Uint8Array(0),
								Trailers: [],
							},

							Response,
						);

					return Trailer;
				},
			)
			.then((Trailer) => {
				if (Closed) return;

				Finish(Trailer.Status, Trailer.Message);
			})
			.catch((Failure: unknown) => {
				if (Closed) return;

				if (Failure instanceof Error && Failure.name === "AbortError") {
					Finish(GrpcStatus.Canceled, "aborted");

					return;
				}

				Finish(
					GrpcStatus.Unavailable,

					`GrpcChannelClient:ConnectWeb:${Failure instanceof Error ? Failure.message : String(Failure)}`,
				);
			})
			.finally(() => {
				Cleanup();

				if (Signal) Signal.removeEventListener("abort", OnCallerAbort);
			});

		return {
			Dispose: () => {
				Closed = true;

				Controller.abort();

				Cleanup();
			},

			OnEnd: (Handler) => {
				EndHandler = Handler;

				if (EndInfo) Handler(EndInfo.Status, EndInfo.Message);
			},
		};
	};

	return {
		Dispose: () => {},

		Strategy: "ConnectWeb",

		Unary,

		Watch,
	};
}

// ============================================================================
// GrpcChannelClient
// ============================================================================

/** Build the RendererService client over the selected transport strategy. */
export function CreateGrpcChannelClient(
	Options: GrpcChannelClientOptions = {},
): GrpcChannelClient {
	const Shell =
		Options.Shell ??
		InjectedValue("__LAND_GRPC_SHELL__") ??
		HostGrpcValue("Shell");

	const Strategy = Options.Strategy ?? ResolveGrpcStrategy(Shell);

	const Endpoint = Options.Endpoint ?? GrpcEndpoint();

	const Token =
		Options.Token ??
		InjectedValue("__LAND_GRPC_TOKEN__") ??
		HostGrpcValue("GrpcToken") ??
		EnvValue("VINE_AUTH_TOKEN");

	const CaPath =
		Options.CaPath ??
		InjectedValue("__LAND_GRPC_CA__") ??
		EnvValue("LAND_MOUNTAIN_GRPC_CA");

	const ConnectionId = Options.ConnectionId ?? NextGrpcConnectionID();

	const Transport =
		Options.Transport ??
		(Strategy === "NativeH2"
			? CreateNativeH2Transport(Endpoint, Token, CaPath)
			: CreateConnectWebTransport(Endpoint, Token));

	const Identifiers = new Map<string, number>();

	const Correlations = new Map<number, string>();

	const Subscriptions = new Set<GrpcSubscription>();

	const Sessions = new Set<GrpcStreamSession>();

	let NextIdentifier = 0;

	let Disposed = false;

	let LastChannelId = 0;

	let ChannelService: TauriMainProcessService | undefined;

	let ClientRef: GrpcChannelClient | undefined;

	const AcquireIdentifier = (CorrelationID: string): number => {
		const Existing = Identifiers.get(CorrelationID);

		if (Existing !== undefined) return Existing;

		NextIdentifier += 1;

		Identifiers.set(CorrelationID, NextIdentifier);

		Correlations.set(NextIdentifier, CorrelationID);

		return NextIdentifier;
	};

	const ReleaseIdentifier = (CorrelationID: string): void => {
		const Identifier = Identifiers.get(CorrelationID);

		if (Identifier === undefined) return;

		Identifiers.delete(CorrelationID);

		Correlations.delete(Identifier);
	};

	const RequestOptions = (
		CallOptions: GrpcCallOptions,
	): GrpcRequestOptions => {
		const Out: { Signal?: AbortSignal; TimeoutMs?: number } = {};

		if (CallOptions.Signal !== undefined) Out.Signal = CallOptions.Signal;

		const TimeoutMs = CallOptions.TimeoutMs ?? Options.TimeoutMs;

		if (TimeoutMs !== undefined) Out.TimeoutMs = TimeoutMs;

		return Out;
	};

	const SendCancel = async (
		RequestIdentifier: number,

		Reason: string,
	): Promise<void> => {
		try {
			const Body = EncodeCancelOperation({
				RequestIdentifierToCancel: RequestIdentifier,
			});

			const Reply = await Transport.Unary(RendererCancelPath, Body, {
				TimeoutMs: 5000,
			});

			if (Reply.Status !== GrpcStatus.Ok) {
				_GrpcTrace(
					`cancel-status:${Reply.Status}:${Reason}:${RequestIdentifier}`,
				);
			}
		} catch (Failure) {
			_GrpcTrace(`cancel-error:${String(Failure)}`);
		}
	};

	const Cancel = async (
		CorrelationIDOrIdentifier: string | number,
	): Promise<void> => {
		const Identifier =
			typeof CorrelationIDOrIdentifier === "number"
				? CorrelationIDOrIdentifier
				: Identifiers.get(CorrelationIDOrIdentifier);

		if (Identifier === undefined) return;

		await SendCancel(Identifier, "cancel");
	};

	const Call = async <T>(
		Method: string,

		Params: unknown = [],

		CallOptions: GrpcCallOptions = {},
	): Promise<T> => {
		const CorrelationID = CallOptions.CorrelationID ?? NextCorrelationID();

		const RequestIdentifier = AcquireIdentifier(CorrelationID);

		const Message = EncodeGenericRequest({
			Method,

			Parameter: EncodeJson(Params),

			RequestIdentifier,
		});

		try {
			return await RequestWithCancellation<T>(
				CorrelationID,

				CallOptions,

				async () => {
					const Reply = await Transport.Unary(
						RendererCallPath,

						Message,

						RequestOptions(CallOptions),
					);

					if (Reply.Status !== GrpcStatus.Ok) {
						throw new GrpcError(
							Reply.Status,

							Reply.Message ||
								`RendererService.Call ${Method} failed`,
						);
					}

					const Response = DecodeGenericResponse(Reply.Body);

					if (Response.Error !== undefined) {
						throw new RendererRpcError(Response.Error);
					}

					return DecodeJson<T>(Response.Result);
				},

				(Reason) => {
					void SendCancel(RequestIdentifier, Reason);
				},
			);
		} finally {
			ReleaseIdentifier(CorrelationID);
		}
	};

	const Notify = async (
		Method: string,

		Params: unknown = [],
	): Promise<void> => {
		const Body = EncodeGenericNotification({
			Method,

			Parameter: EncodeJson(Params),
		});

		const Reply = await Transport.Unary(
			RendererNotifyPath,

			Body,

			Options.TimeoutMs !== undefined
				? { TimeoutMs: Options.TimeoutMs }
				: {},
		);

		if (Reply.Status !== GrpcStatus.Ok) {
			throw new GrpcError(
				Reply.Status,

				Reply.Message || `RendererService.Notify ${Method} failed`,
			);
		}
	};

	const Watch = (
		Filter: string,

		Handler: (Event: GrpcWatchEvent) => void,
	): GrpcSubscription => {
		const Body = EncodeGenericNotification({
			Method: Filter,

			Parameter: new Uint8Array(0),
		});

		let Active = true;

		const Stream = Transport.Watch(
			RendererWatchPath,

			Body,

			(Message) => {
				if (!Active) return;

				let Envelope;

				try {
					Envelope = DecodeEnvelope(Message);
				} catch (Failure) {
					_GrpcTrace(`watch-decode:${String(Failure)}`);

					return;
				}

				if (Envelope.ChannelId !== 0)
					LastChannelId = Envelope.ChannelId;

				if (Envelope.Notification === undefined) return;

				try {
					const Notification = DecodeGenericNotification(
						Envelope.Notification,
					);

					Handler({
						ChannelId: Envelope.ChannelId,

						Method: Notification.Method,

						Payload: DecodeJsonValue(Notification.Parameter),
					});
				} catch (Failure) {
					_GrpcTrace(`watch-notification:${String(Failure)}`);
				}
			},
		);

		Stream.OnEnd((Status, Message) => {
			if (Status !== GrpcStatus.Ok) {
				_GrpcTrace(`watch-end:${Status}:${Message}`);
			}
		});

		const Subscription: GrpcSubscription = {
			dispose: () => {
				if (!Active) return;

				Active = false;

				Stream.Dispose();

				Subscriptions.delete(Subscription);
			},
		};

		Subscriptions.add(Subscription);

		return Subscription;
	};

	const OpenStream = (
		Handlers: GrpcStreamHandlers = {},
	): GrpcStreamSession => {
		if (Transport.OpenStream === undefined) {
			// gRPC-Web has no bidirectional fetch: unary calls plus a Watch
			// subscription carry the same API shape.
			const Subscription = Watch("*", (Event) => {
				Handlers.OnNotification?.(
					Event.Method,

					Event.Payload,

					Event.ChannelId,
				);
			});

			let DisposedSession = false;

			const Fallback: GrpcStreamSession = {
				get ChannelId() {
					return LastChannelId;
				},

				Cancel: (CorrelationID) => {
					void Cancel(CorrelationID);
				},

				Call: <T>(
					Method: string,

					Params: unknown = [],

					SessionOptions: GrpcCallOptions = {},
				): Promise<T> =>
					DisposedSession
						? Promise.reject(
								new GrpcError(
									GrpcStatus.Canceled,

									"GrpcChannelClient:stream-disposed",
								),
							)
						: Call<T>(Method, Params, SessionOptions),

				Dispose: () => {
					if (DisposedSession) return;

					DisposedSession = true;

					Subscription.dispose();

					Sessions.delete(Fallback);
				},

				Notify: (Method, Params = []) =>
					DisposedSession
						? Promise.reject(
								new GrpcError(
									GrpcStatus.Canceled,

									"GrpcChannelClient:stream-disposed",
								),
							)
						: Notify(Method, Params),
			};

			Sessions.add(Fallback);

			return Fallback;
		}

		let ChannelId = 0;

		let DisposedSession = false;

		const Pending = new Map<
			number,
			{
				Resolve: (Value: unknown) => void;

				Reject: (Error: unknown) => void;

				CorrelationID: string;
			}
		>();

		const Stream = Transport.OpenStream(
			RendererOpenStreamPath,

			(Message) => {
				if (DisposedSession) return;

				let Envelope;

				try {
					Envelope = DecodeEnvelope(Message);
				} catch (Failure) {
					Handlers.OnError?.(Failure);

					return;
				}

				if (Envelope.ChannelId !== 0) {
					ChannelId = Envelope.ChannelId;

					LastChannelId = Envelope.ChannelId;
				}

				if (Envelope.Response !== undefined) {
					let Response: GenericResponse;

					try {
						Response = DecodeGenericResponse(Envelope.Response);
					} catch (Failure) {
						Handlers.OnError?.(Failure);

						return;
					}

					Handlers.OnResponse?.(Response);

					const Entry = Pending.get(Response.RequestIdentifier);

					if (Entry === undefined) return;

					Pending.delete(Response.RequestIdentifier);

					ReleaseIdentifier(Entry.CorrelationID);

					if (Response.Error !== undefined) {
						Entry.Reject(new RendererRpcError(Response.Error));
					} else {
						Entry.Resolve(DecodeJson(Response.Result));
					}

					return;
				}

				if (Envelope.Notification !== undefined) {
					try {
						const Notification = DecodeGenericNotification(
							Envelope.Notification,
						);

						Handlers.OnNotification?.(
							Notification.Method,

							DecodeJsonValue(Notification.Parameter),

							Envelope.ChannelId,
						);
					} catch (Failure) {
						Handlers.OnError?.(Failure);
					}
				}
			},
		);

		let SessionRef: GrpcStreamSession | undefined;

		Stream.OnEnd((Status, Message) => {
			if (DisposedSession) return;

			DisposedSession = true;

			const Error =
				Status === GrpcStatus.Ok
					? new GrpcError(
							GrpcStatus.Canceled,

							"GrpcChannelClient:stream-closed",
						)
					: new GrpcError(Status, Message);

			for (const [Identifier, Entry] of Pending) {
				Pending.delete(Identifier);

				ReleaseIdentifier(Entry.CorrelationID);

				Entry.Reject(Error);
			}

			Handlers.OnError?.(Error);

			if (SessionRef) Sessions.delete(SessionRef);
		});

		const Session: GrpcStreamSession = {
			get ChannelId() {
				return ChannelId;
			},

			Cancel: (CorrelationID) => {
				const Identifier = Identifiers.get(CorrelationID);

				if (Identifier === undefined || DisposedSession) return;

				Stream.Write(
					Frame(
						EncodeEnvelopeCancel(
							EncodeCancelOperation({
								RequestIdentifierToCancel: Identifier,
							}),

							ChannelId,
						),
					),
				);
			},

			Call: async <T>(
				Method: string,

				Params: unknown = [],

				SessionOptions: GrpcCallOptions = {},
			): Promise<T> => {
				if (DisposedSession) {
					throw new GrpcError(
						GrpcStatus.Canceled,

						"GrpcChannelClient:stream-disposed",
					);
				}

				const CorrelationID =
					SessionOptions.CorrelationID ?? NextCorrelationID();

				const RequestIdentifier = AcquireIdentifier(CorrelationID);

				const Body = EncodeGenericRequest({
					Method,

					Parameter: EncodeJson(Params),

					RequestIdentifier,
				});

				try {
					return await RequestWithCancellation<T>(
						CorrelationID,

						SessionOptions,

						() =>
							new Promise<T>((Resolve, Reject) => {
								Pending.set(RequestIdentifier, {
									CorrelationID,

									Reject: (Error) => Reject(Error),

									Resolve: (Value) => Resolve(Value as T),
								});

								Stream.Write(
									Frame(
										EncodeEnvelopeRequest(
											Body,

											ChannelId,
										),
									),
								);
							}),

						(Reason) => {
							if (DisposedSession) return;

							Stream.Write(
								Frame(
									EncodeEnvelopeCancel(
										EncodeCancelOperation({
											RequestIdentifierToCancel:
												RequestIdentifier,
										}),

										ChannelId,
									),
								),
							);

							_GrpcTrace(
								`stream-cancel:${Reason}:${RequestIdentifier}`,
							);
						},
					);
				} finally {
					Pending.delete(RequestIdentifier);

					ReleaseIdentifier(CorrelationID);
				}
			},

			Dispose: () => {
				if (DisposedSession) return;

				DisposedSession = true;

				for (const [Identifier, Entry] of Pending) {
					Pending.delete(Identifier);

					ReleaseIdentifier(Entry.CorrelationID);

					Entry.Reject(
						new GrpcError(
							GrpcStatus.Canceled,

							"GrpcChannelClient:stream-disposed",
						),
					);
				}

				Stream.Dispose();

				Sessions.delete(Session);
			},

			Notify: async (Method, Params = []) => {
				if (DisposedSession) {
					throw new GrpcError(
						GrpcStatus.Canceled,

						"GrpcChannelClient:stream-disposed",
					);
				}

				const Body = EncodeGenericNotification({
					Method,

					Parameter: EncodeJson(Params),
				});

				Stream.Write(
					Frame(EncodeEnvelopeNotification(Body, ChannelId)),
				);
			},
		};

		SessionRef = Session;

		Sessions.add(Session);

		return Session;
	};

	const GetChannel = (ChannelName: string): GrpcChannel => {
		if (ChannelService === undefined) {
			if (ClientRef === undefined) {
				throw new Error("GrpcChannelClient:not-initialized");
			}

			// One channel implementation for both transports: the Tauri channel
			// bridge over the gRPC MountainDispatch keeps stubs, tiers, routing,
			// file-system shaping and listen reshaping in one place.
			ChannelService = new TauriMainProcessService(
				0,

				CreateGrpcMountainDispatch(ClientRef),
			);
		}

		return ChannelService.getChannel(ChannelName) as unknown as GrpcChannel;
	};

	const Client: GrpcChannelClient = {
		Cancel,

		Call,

		CorrelationOf: (Identifier) => Correlations.get(Identifier),

		get Endpoint() {
			return Endpoint;
		},

		get ConnectionId() {
			return ConnectionId;
		},

		getChannel: GetChannel,

		IdentifierOf: (CorrelationID) => Identifiers.get(CorrelationID),

		Notify,

		OpenStream,

		registerChannel: (_ChannelName: string, _Channel: unknown) => {},

		get Strategy() {
			return Transport.Strategy;
		},

		Watch,

		dispose: () => {
			if (Disposed) return;

			Disposed = true;

			try {
				ChannelService?.dispose();
			} catch {}

			ChannelService = undefined;

			for (const Session of [...Sessions]) {
				try {
					Session.Dispose();
				} catch {}
			}

			Sessions.clear();

			for (const Subscription of [...Subscriptions]) {
				try {
					Subscription.dispose();
				} catch {}
			}

			Subscriptions.clear();

			Identifiers.clear();

			Correlations.clear();

			try {
				Transport.Dispose();
			} catch {}
		},
	};

	ClientRef = Client;

	return Client;
}

/** Adapt a gRPC client to the `MountainDispatch` seam. */
export function CreateGrpcMountainDispatch(
	Client: GrpcChannelClient,
): MountainDispatch {
	const ToOptions = (Options: MountainDispatchOptions): GrpcCallOptions => {
		const Out: {
			Signal?: AbortSignal;

			Token?: CancellationTokenLike;

			TimeoutMs?: number;
		} = {};

		if (Options.Signal !== undefined) Out.Signal = Options.Signal;

		if (Options.Token !== undefined) Out.Token = Options.Token;

		if (Options.TimeoutMs !== undefined) Out.TimeoutMs = Options.TimeoutMs;

		return Out;
	};

	return {
		Available: () => true,

		Dispose: () => Client.dispose(),

		Listen: (
			Event: string,

			Handler: (Payload: unknown) => void,
		): MountainDispatchSubscription => {
			const Subscription = Client.Watch(Event, (WatchEvent) =>
				Handler(WatchEvent.Payload),
			);

			return { dispose: () => Subscription.dispose() };
		},

		Notify: (Method: string, Params: unknown[] = []) =>
			Client.Notify(Method, Params),

		Request: <T = unknown>(
			Method: string,

			Params: unknown[],

			Options: MountainDispatchOptions = {},
		): Promise<T> => Client.Call<T>(Method, Params, ToOptions(Options)),
	};
}

/** Trace one gRPC client diagnostic through `performance.mark`, never `console.*`. */
function _GrpcTrace(Message: string): void {
	try {
		performance.mark(`land:grpc-client:${Message}`);
	} catch {}
}
