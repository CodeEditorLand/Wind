/** Build the native `node:http2` transport (the dynamic import keeps browser bundles clean). */

import ConcatBytes from "../Support/ConcatBytes.js";

import type gRPCBidiStream from "../Contract/Transport/gRPCBidiStream.js";

import type gRPCRequestOptions from "../Contract/Transport/gRPCRequestOptions.js";

import type gRPCServerStream from "../Contract/Transport/gRPCServerStream.js";

import gRPCTokenHeader from "../Path/gRPCTokenHeader.js";

import type gRPCTransport from "../Contract/Transport/gRPCTransport.js";

import type gRPCUnaryResult from "../Contract/Transport/gRPCUnaryResult.js";

import IsLoopbackgRPCEndpoint from "../Endpoint/IsLoopbackgRPCEndpoint.js";

import RequestSignal from "../Support/RequestSignal.js";

import type * as HTTP2 from "node:http2";

import {
	DecodegRPCMessage,
	DrainFrames,
	Frame,
	gRPCError,
	gRPCStatus,
} from "../../../Transport/Codec.js";

export default (
	Endpoint: string,

	Token?: string,

	CaPath?: string,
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

		const NodeHTTP2 = await import("node:http2");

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

				for (const Queued of Queue.splice(0)) {
					Stream.write(Frame(Queued));
				}

				if (EndRequested) Stream.end();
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
};
