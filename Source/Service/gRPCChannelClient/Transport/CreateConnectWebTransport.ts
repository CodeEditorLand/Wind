/** Build the browser gRPC-Web transport over `fetch`. */

import {
	DecodeConnectEndStream,
	DecodegRPCWebTrailers,
	DrainFrames,
	Frame,
	gRPCError,
	gRPCStatus,
	gRPCStatusOfConnect,
} from "../../../Transport/Codec.js";
import type gRPCRequestOptions from "../Contract/Transport/gRPCRequestOptions.js";
import type gRPCServerStream from "../Contract/Transport/gRPCServerStream.js";
import type gRPCTransport from "../Contract/Transport/gRPCTransport.js";
import type gRPCUnaryResult from "../Contract/Transport/gRPCUnaryResult.js";
import gRPCTokenHeader from "../Path/gRPCTokenHeader.js";
import ConcatBytes from "../Support/ConcatBytes.js";
import RequestSignal from "../Support/RequestSignal.js";
import StatusFromFrames from "./StatusFromFrames.js";

export default (
	Endpoint: string,

	Token?: string,
): gRPCTransport => {
	const URL = (Path: string): string =>
		`${Endpoint.replace(/\/$/, "")}${Path}`;

	const Headers = (): Record<string, string> => {
		const Out: Record<string, string> = {
			"content-type": "application/grpc-web+proto",

			"x-grpc-web": "1",

			"x-user-agent": "land-wind/1",
		};

		if (Token) Out[gRPCTokenHeader] = Token;

		return Out;
	};

	const Unary = async (
		Path: string,

		Message: Uint8Array,

		Options: gRPCRequestOptions = {},
	): Promise<gRPCUnaryResult> => {
		const { Signal, Cleanup } = RequestSignal(Options);

		const Init: RequestInit = {
			body: Frame(Message) as unknown as BodyInit,

			headers: Headers(),

			method: "POST",
		};

		if (Signal) Init.signal = Signal;

		try {
			const Response = await fetch(URL(Path), Init);

			const Frames = DrainFrames(
				new Uint8Array(await Response.arrayBuffer()),
			);

			const Trailer = StatusFromFrames(Frames, Response);

			return {
				Body: Frames.Messages[0] ?? new Uint8Array(0),

				Message: Trailer.Message,

				Status: Trailer.Status,
			};
		} catch (Failure: unknown) {
			if (Failure instanceof Error && Failure.name === "AbortError") {
				throw new gRPCError(
					gRPCStatus.Canceled,

					"gRPCChannelClient:aborted",
				);
			}

			throw new gRPCError(
				gRPCStatus.Unavailable,

				`gRPCChannelClient:ConnectWeb:${Failure instanceof Error ? Failure.message : String(Failure)}`,
			);
		} finally {
			Cleanup();
		}
	};

	const Watch = (
		Path: string,

		Message: Uint8Array,

		Handler: (Message: Uint8Array) => void,

		Options: gRPCRequestOptions = {},
	): gRPCServerStream => {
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

		fetch(URL(Path), Init)
			.then(
				async (
					Response,
				): Promise<{ Status: number; Message: string }> => {
					const Body = Response.body;

					let Trailer:
						| { Status: number; Message: string }
						| undefined;

					if (!Body) {
						const Frames = DrainFrames(
							new Uint8Array(await Response.arrayBuffer()),
						);

						for (const Item of Frames.Messages) Handler(Item);

						Trailer = StatusFromFrames(Frames, Response);

						return Trailer;
					}

					const Reader = Body.getReader();

					let Pending: Uint8Array = new Uint8Array(0);

					let LastTrailer:
						| { Status: number; Message: string }
						| undefined;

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
							LastTrailer = DecodegRPCWebTrailers(
								Frames.Trailers[Frames.Trailers.length - 1]!,
							);
						}

						if (Frames.EndStream.length > 0) {
							const End = DecodeConnectEndStream(
								Frames.EndStream[Frames.EndStream.length - 1]!,
							);

							LastTrailer =
								End.Error === undefined
									? { Message: "", Status: gRPCStatus.Ok }
									: {
											Message: End.Error.Message,

											Status: gRPCStatusOfConnect(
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
					Finish(gRPCStatus.Canceled, "aborted");

					return;
				}

				Finish(
					gRPCStatus.Unavailable,

					`gRPCChannelClient:ConnectWeb:${Failure instanceof Error ? Failure.message : String(Failure)}`,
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
