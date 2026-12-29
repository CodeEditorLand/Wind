/**
 * Build the native `node:http2` transport (the dynamic import keeps browser bundles clean).
 *
 * ## Contract
 *
 * - `OpenStream` keeps one FIFO outbound queue for frames written before the
 *   HTTP/2 session connects, bounded by the authored Transport Policy limit
 *   `gRPC_SINK_CAPACITY` (`Common::Transport::Policy`). A write past the bound
 *   throws a typed `gRPCError` (`ResourceExhausted`) so `gRPCSession.Call` and
 *   `gRPCSession.Notify` reject instead of growing an unbounded queue; `Cancel`
 *   treats the same write as best-effort and never throws.
 * - Once connected, `Write` honours HTTP/2 stream backpressure: a write whose
 *   `write()` returns `false` or whose stream reports `writableNeedDrain`
 *   enters the same bounded queue and resumes in order on the stream's
 *   `drain` event. Request frames are never dropped silently; a stream write
 *   failure surfaces as a typed `gRPCError`.
 * - This transport is the single owner of gRPC framing for `OpenStream` (the
 *   session hands it unframed `Envelope` bytes, exactly like `Unary`/`Watch`),
 *   so every queued message is framed once on write.
 * - Ordering is preserved across the pre-connect and backpressure phases: the
 *   queue drains FIFO, and `End()` closes the writable side only after every
 *   queued frame has been written.
 *
 * ## Limits
 *
 * - `TransportOptions.HTTP2` is an optional module seam for static tests; when
 *   omitted the transport dynamically imports `node:http2`.
 */

import type * as HTTP2 from "node:http2";

import {
	gRPC_SINK_CAPACITY,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import {
	DecodegRPCMessage,
	DrainFrames,
	Frame,
	gRPCError,
	gRPCStatus,
} from "../../../Transport/Codec.js";

import type gRPCBidiStream from "../Contract/Transport/gRPCBidiStream.js";

import type gRPCRequestOptions from "../Contract/Transport/gRPCRequestOptions.js";

import type gRPCServerStream from "../Contract/Transport/gRPCServerStream.js";

import type gRPCTransport from "../Contract/Transport/gRPCTransport.js";

import type gRPCUnaryResult from "../Contract/Transport/gRPCUnaryResult.js";

import IsLoopbackgRPCEndpoint from "../Endpoint/IsLoopbackgRPCEndpoint.js";

import gRPCTokenHeader from "../Path/gRPCTokenHeader.js";

import ConcatBytes from "../Support/ConcatBytes.js";

import RequestSignal from "../Support/RequestSignal.js";

export default (
	Endpoint: string,

	Token?: string,

	CaPath?: string,

	TransportOptions: {
		readonly HTTP2?: typeof import("node:http2");
	} = {},
): gRPCTransport => {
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

		if (Token) Out[gRPCTokenHeader] = Token;

		return Out;
	};

	const Connect = async (): Promise<HTTP2.ClientHttp2Session> => {
		if (Disposed) {
			throw new gRPCError(
				gRPCStatus.Unavailable,

				"gRPCChannelClient:disposed",
			);
		}

		if (Session && !Session.closed && !Session.destroyed) return Session;

		const NodeHTTP2 = TransportOptions.HTTP2 ?? (await import("node:http2"));

		const EndpointURL = new URL(Endpoint);

		let Options: HTTP2.SecureClientSessionOptions | undefined;

		if (EndpointURL.protocol === "https:") {
			let Ca: Buffer | undefined;

			if (CaPath) {
				Ca = (await import("node:fs")).readFileSync(CaPath);
			}

			if (Ca) {
				Options = { ca: Ca, rejectUnauthorized: true };
			} else if (IsLoopbackgRPCEndpoint(EndpointURL)) {
				Options = { rejectUnauthorized: false };
			} else {
				throw new gRPCError(
					gRPCStatus.Unavailable,

					"gRPCChannelClient:NativeH2:TLS:CaPath required for a non-loopback https endpoint",
				);
			}
		}

		const Connected = await new Promise<HTTP2.ClientHttp2Session>(
			(Resolve, Reject) => {
				const Client = NodeHTTP2.connect(EndpointURL.origin, Options);

				Client.once("connect", () => Resolve(Client));

				Client.once("error", (Failure: Error) => {
					try {
						Client.destroy();
					} catch {}

					Reject(
						new gRPCError(
							gRPCStatus.Unavailable,

							`gRPCChannelClient:Connect:${Failure.message}`,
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

		Options: gRPCRequestOptions = {},
	): Promise<gRPCUnaryResult> =>
		new Promise<gRPCUnaryResult>((Resolve, Reject) => {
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
							new gRPCError(
								gRPCStatus.Canceled,

								"gRPCChannelClient:aborted",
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
							new gRPCError(
								gRPCStatus.Unavailable,

								`gRPCChannelClient:Stream:${Failure.message}`,
							),
						);
					});

					Request.on("end", () => {
						if (Settled) return;

						Settled = true;

						Cleanup();

						const Numeric = Number(Status);

						const Text = DecodegRPCMessage(StatusMessage);

						if (Numeric !== gRPCStatus.Ok) {
							Resolve({
								Body: new Uint8Array(0),

								Message: Text || "unknown",

								Status: Numeric,
							});

							return;
						}

						Resolve({
							Body:
								DrainFrames(
									Buffer.concat(
										Chunks,
									) as unknown as Uint8Array,
								).Messages[0] ?? new Uint8Array(0),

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

		Options: gRPCRequestOptions = {},
	): gRPCServerStream => {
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

					Finish(gRPCStatus.Canceled, "aborted");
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
						Finish(gRPCStatus.Internal, "frame-decode-failed");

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
						gRPCStatus.Unavailable,

						`gRPCChannelClient:Stream:${Failure.message}`,
					);
				});

				Stream.on("end", () => {
					Cleanup();

					Finish(Number(Status), DecodegRPCMessage(StatusMessage));
				});

				Stream.end(Frame(Message));
			})
			.catch((Failure: unknown) => {
				Finish(
					gRPCStatus.Unavailable,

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

		Options: gRPCRequestOptions = {},
	): gRPCBidiStream => {
		let Request: HTTP2.ClientHttp2Stream | undefined;

		let EndHandler: ((Status: number, Message: string) => void) | undefined;

		let EndInfo: { Status: number; Message: string } | undefined;

		let Finished = false;

		let Closed = false;

		let EndRequested = false;

		let Ended = false;

		let Backpressured = false;

		const OutboundQueue: Uint8Array[] = [];

		const Finish = (Status: number, Message: string): void => {
			if (Finished) return;

			Finished = true;

			OutboundQueue.length = 0;

			EndInfo = { Message, Status };

			EndHandler?.(Status, Message);
		};

		const Refuse = (): never => {
			throw new gRPCError(
				gRPCStatus.ResourceExhausted,

				`gRPCChannelClient:NativeH2:stream-queue-overflow:${gRPC_SINK_CAPACITY} pending frames`,
			);
		};

		const Enqueue = (Message: Uint8Array): void => {
			if (OutboundQueue.length >= gRPC_SINK_CAPACITY) Refuse();

			OutboundQueue.push(Message);
		};

		const WriteFrame = (Message: Uint8Array): boolean => {
			try {
				return Request!.write(Frame(Message));
			} catch (Failure) {
				throw new gRPCError(
					gRPCStatus.Unavailable,

					`gRPCChannelClient:NativeH2:stream-write:${
						Failure instanceof Error
							? Failure.message
							: String(Failure)
					}`,
				);
			}
		};

		const EndStream = (): void => {
			if (Ended || !Request) return;

			Ended = true;

			try {
				Request.end();
			} catch {}
		};

		const Flush = (): void => {
			if (!Request || Closed || Finished) return;

			try {
				while (!Backpressured && OutboundQueue.length > 0) {
					if (Request.writableNeedDrain) {
						Backpressured = true;

						break;
					}

					const Next = OutboundQueue.shift()!;

					if (!WriteFrame(Next)) {
						Backpressured = true;

						break;
					}
				}
			} catch (Failure) {
				Finish(
					gRPCStatus.Unavailable,

					Failure instanceof Error
						? Failure.message
						: String(Failure),
				);

				return;
			}

			if (EndRequested && OutboundQueue.length === 0) EndStream();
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

					Finish(gRPCStatus.Canceled, "aborted");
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
						Finish(gRPCStatus.Internal, "frame-decode-failed");

						return;
					}

					Pending = Drained.Rest;

					for (const Item of Drained.Messages) Handler(Item);
				});

				Stream.on("trailers", (Trailers) => {
					ReadStatus(Trailers as Record<string, any>);
				});

				Stream.on("drain", () => {
					Backpressured = false;

					Flush();
				});

				Stream.on("error", (Failure: Error) => {
					Finish(
						gRPCStatus.Unavailable,

						`gRPCChannelClient:Stream:${Failure.message}`,
					);
				});

				Stream.on("end", () => {
					Cleanup();

					Finish(Number(Status), DecodegRPCMessage(StatusMessage));
				});

				Flush();
			})
			.catch((Failure: unknown) => {
				Finish(
					gRPCStatus.Unavailable,

					Failure instanceof Error
						? Failure.message
						: String(Failure),
				);
			});

		return {
			Dispose: () => {
				Closed = true;

				OutboundQueue.length = 0;

				Cleanup();

				try {
					Request?.close();
				} catch {}
			},

			End: () => {
				if (Closed) return;

				EndRequested = true;

				if (OutboundQueue.length === 0) EndStream();
			},

			OnEnd: (Handler) => {
				EndHandler = Handler;

				if (EndInfo) Handler(EndInfo.Status, EndInfo.Message);
			},

			Write: (Message: Uint8Array) => {
				if (Closed) return;

				if (
					Request &&
					!Backpressured &&
					OutboundQueue.length === 0
				) {
					if (Request.writableNeedDrain) {
						Backpressured = true;
					} else {
						if (!WriteFrame(Message)) Backpressured = true;

						return;
					}
				}

				Enqueue(Message);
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
};
