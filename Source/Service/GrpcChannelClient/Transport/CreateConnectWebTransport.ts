/** Build the browser gRPC-Web transport over `fetch`. */

import ConcatBytes from "../Support/ConcatBytes.js";
import type GrpcRequestOptions from "../Contract/Transport/GrpcRequestOptions.js";
import type GrpcServerStream from "../Contract/Transport/GrpcServerStream.js";
import GrpcTokenHeader from "../Path/GrpcTokenHeader.js";
import type GrpcTransport from "../Contract/Transport/GrpcTransport.js";
import type GrpcUnaryResult from "../Contract/Transport/GrpcUnaryResult.js";
import RequestSignal from "../Support/RequestSignal.js";
import StatusFromFrames from "./StatusFromFrames.js";
import { DecodeConnectEndStream, DecodeGrpcWebTrailers, DrainFrames, Frame, GrpcError, GrpcStatus, GrpcStatusOfConnect } from "../../../Transport/Codec.js";

export default (
	Endpoint: string,

	Token?: string,
): GrpcTransport => {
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
};
