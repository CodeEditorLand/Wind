/** Build the RendererService client over the selected transport strategy. */

import { gRPC_MAX_PENDING_REQUESTS } from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import TraceMark from "../../../Function/TraceMark.js";
import {
	DecodeEnvelope,
	DecodeGenericNotification,
	DecodeGenericResponse,
	EncodeCancelOperation,
	EncodeEnvelopeCancel,
	EncodeEnvelopeNotification,
	EncodeEnvelopeRequest,
	EncodeGenericNotification,
	EncodeGenericRequest,
	gRPCError,
	gRPCStatus,
	type GenericResponse,
} from "../../../Transport/Codec.js";
import {
	NextCorrelationID,
	RequestWithCancellation,
} from "../../Correlation.js";
import { TauriMainProcessService } from "../../TauriMainProcessService.js";
import type gRPCCallOptions from "../Contract/Channel/gRPCCallOptions.js";
import type gRPCChannel from "../Contract/Channel/gRPCChannel.js";
import type gRPCChannelClient from "../Contract/Channel/gRPCChannelClient.js";
import type gRPCChannelClientOptions from "../Contract/Channel/gRPCChannelClientOptions.js";
import type gRPCStreamHandlers from "../Contract/Channel/gRPCStreamHandlers.js";
import type gRPCStreamSession from "../Contract/Channel/gRPCStreamSession.js";
import type gRPCSubscription from "../Contract/Channel/gRPCSubscription.js";
import type gRPCWatchEvent from "../Contract/Channel/gRPCWatchEvent.js";
import type gRPCRequestOptions from "../Contract/Transport/gRPCRequestOptions.js";
import CreategRPCMountainDispatch from "../Dispatch/CreategRPCMountainDispatch.js";
import EnvValue from "../Endpoint/EnvValue.js";
import gRPCEndpoint from "../Endpoint/gRPCEndpoint.js";
import HostgRPCValue from "../Endpoint/HostgRPCValue.js";
import InjectedValue from "../Endpoint/InjectedValue.js";
import NextgRPCConnectionID from "../Endpoint/NextgRPCConnectionID.js";
import ResolvegRPCStrategy from "../Endpoint/ResolvegRPCStrategy.js";
import RendererRPCError from "../Error/RendererRPCError.js";
import RendererCallPath from "../Path/RendererCallPath.js";
import RendererCancelPath from "../Path/RendererCancelPath.js";
import RendererNotifyPath from "../Path/RendererNotifyPath.js";
import RendererOpenStreamPath from "../Path/RendererOpenStreamPath.js";
import RendererWatchPath from "../Path/RendererWatchPath.js";
import DecodeJSON from "../Support/DecodeJSON.js";
import DecodeJSONValue from "../Support/DecodeJSONValue.js";
import EncodeJSON from "../Support/EncodeJSON.js";
import CreateConnectWebTransport from "../Transport/CreateConnectWebTransport.js";
import CreateNativeH2Transport from "../Transport/CreateNativeH2Transport.js";

export default (Options: gRPCChannelClientOptions = {}): gRPCChannelClient => {
	const Shell =
		Options.Shell ??
		InjectedValue("__LAND_GRPC_SHELL__") ??
		HostgRPCValue("gRPCShell");

	const Strategy = Options.Strategy ?? ResolvegRPCStrategy(Shell);

	const Endpoint = Options.Endpoint ?? gRPCEndpoint();

	const Token =
		Options.Token ??
		InjectedValue("__LAND_GRPC_TOKEN__") ??
		HostgRPCValue("gRPCToken") ??
		EnvValue("VINE_AUTH_TOKEN");

	const CaPath =
		Options.CaPath ??
		InjectedValue("__LAND_GRPC_CA__") ??
		EnvValue("LAND_MOUNTAIN_GRPC_CA");

	const ConnectionID = Options.ConnectionID ?? NextgRPCConnectionID();

	const Transport =
		Options.Transport ??
		(Strategy === "NativeH2"
			? CreateNativeH2Transport(Endpoint, Token, CaPath)
			: CreateConnectWebTransport(Endpoint, Token));

	const Identifiers = new Map<string, number>();

	const Correlations = new Map<number, string>();

	const Subscriptions = new Set<gRPCSubscription>();

	const Sessions = new Set<gRPCStreamSession>();

	let NextIdentifier = 0;

	let Disposed = false;

	let LastChannelID = 0;

	let ChannelService: TauriMainProcessService | undefined;

	let ClientRef: gRPCChannelClient | undefined;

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
		CallOptions: gRPCCallOptions,
	): gRPCRequestOptions => {
		const Out: {
			Signal?: AbortSignal;

			TimeoutMs?: number;

			Clock?: gRPCRequestOptions["Clock"];
		} = {};

		if (CallOptions.Signal !== undefined) Out.Signal = CallOptions.Signal;

		if (CallOptions.Clock !== undefined) Out.Clock = CallOptions.Clock;

		const TimeoutMs = CallOptions.TimeoutMs ?? Options.TimeoutMs;

		if (TimeoutMs !== undefined) Out.TimeoutMs = TimeoutMs;

		return Out;
	};

	const SendCancel = async (
		RequestIdentifier: number,

		Reason: string,
	): Promise<void> => {
		try {
			const Reply = await Transport.Unary(
				RendererCancelPath,

				EncodeCancelOperation({
					RequestIdentifierToCancel: RequestIdentifier,
				}),

				{
					TimeoutMs: 5000,
				},
			);

			if (Reply.Status !== gRPCStatus.Ok) {
				TraceMark(
					"grpc-client",

					`cancel-status:${Reply.Status}:${Reason}:${RequestIdentifier}`,
				);
			}
		} catch (Failure) {
			TraceMark("grpc-client", `cancel-error:${String(Failure)}`);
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

		CallOptions: gRPCCallOptions = {},
	): Promise<T> => {
		if (Identifiers.size >= gRPC_MAX_PENDING_REQUESTS) {
			throw new gRPCError(
				gRPCStatus.ResourceExhausted,

				`RendererService.Call ${Method} refused: ${gRPC_MAX_PENDING_REQUESTS} pending requests`,
			);
		}

		const CorrelationID = CallOptions.CorrelationID ?? NextCorrelationID();

		const RequestIdentifier = AcquireIdentifier(CorrelationID);

		const Message = EncodeGenericRequest({
			Method,

			Parameter: EncodeJSON(Params),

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

					if (Reply.Status !== gRPCStatus.Ok) {
						throw new gRPCError(
							Reply.Status,

							Reply.Message ||
								`RendererService.Call ${Method} failed`,
						);
					}

					const Response = DecodeGenericResponse(Reply.Body);

					if (Response.Error !== undefined) {
						throw new RendererRPCError(Response.Error);
					}

					return DecodeJSON<T>(Response.Result);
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
		const Reply = await Transport.Unary(
			RendererNotifyPath,

			EncodeGenericNotification({
				Method,

				Parameter: EncodeJSON(Params),
			}),

			Options.TimeoutMs !== undefined
				? { TimeoutMs: Options.TimeoutMs }
				: {},
		);

		if (Reply.Status !== gRPCStatus.Ok) {
			throw new gRPCError(
				Reply.Status,

				Reply.Message || `RendererService.Notify ${Method} failed`,
			);
		}
	};

	const Watch = (
		Filter: string,

		Handler: (Event: gRPCWatchEvent) => void,
	): gRPCSubscription => {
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
					TraceMark("grpc-client", `watch-decode:${String(Failure)}`);

					return;
				}

				if (Envelope.ChannelID !== 0)
					LastChannelID = Envelope.ChannelID;

				if (Envelope.Notification === undefined) return;

				try {
					const Notification = DecodeGenericNotification(
						Envelope.Notification,
					);

					Handler({
						ChannelID: Envelope.ChannelID,

						Method: Notification.Method,

						Payload: DecodeJSONValue(Notification.Parameter),
					});
				} catch (Failure) {
					TraceMark(
						"grpc-client",

						`watch-notification:${String(Failure)}`,
					);
				}
			},
		);

		Stream.OnEnd((Status, Message) => {
			if (Status !== gRPCStatus.Ok) {
				TraceMark("grpc-client", `watch-end:${Status}:${Message}`);
			}
		});

		const Subscription: gRPCSubscription = {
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
		Handlers: gRPCStreamHandlers = {},
	): gRPCStreamSession => {
		if (Transport.OpenStream === undefined) {
			// gRPC-Web has no bidirectional fetch: unary calls plus a Watch
			// subscription carry the same API shape.
			const Subscription = Watch("*", (Event) => {
				Handlers.OnNotification?.(
					Event.Method,

					Event.Payload,

					Event.ChannelID,
				);
			});

			let DisposedSession = false;

			const Fallback: gRPCStreamSession = {
				get ChannelID() {
					return LastChannelID;
				},

				Cancel: (CorrelationID) => {
					void Cancel(CorrelationID);
				},

				Call: <T>(
					Method: string,

					Params: unknown = [],

					SessionOptions: gRPCCallOptions = {},
				): Promise<T> =>
					DisposedSession
						? Promise.reject(
								new gRPCError(
									gRPCStatus.Canceled,

									"gRPCChannelClient:stream-disposed",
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
								new gRPCError(
									gRPCStatus.Canceled,

									"gRPCChannelClient:stream-disposed",
								),
							)
						: Notify(Method, Params),
			};

			Sessions.add(Fallback);

			return Fallback;
		}

		let ChannelID = 0;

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

				if (Envelope.ChannelID !== 0) {
					ChannelID = Envelope.ChannelID;

					LastChannelID = Envelope.ChannelID;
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
						Entry.Reject(new RendererRPCError(Response.Error));
					} else {
						Entry.Resolve(DecodeJSON(Response.Result));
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

							DecodeJSONValue(Notification.Parameter),

							Envelope.ChannelID,
						);
					} catch (Failure) {
						Handlers.OnError?.(Failure);
					}
				}
			},
		);

		let SessionRef: gRPCStreamSession | undefined;

		/**
		 * Cancellation is best-effort: a full outbound queue must not make
		 * `Cancel` (or the abort/timeout abandon path) throw.
		 */
		const WriteCancel = (RequestIdentifier: number): void => {
			try {
				Stream.Write(
					EncodeEnvelopeCancel(
						EncodeCancelOperation({
							RequestIdentifierToCancel: RequestIdentifier,
						}),

						ChannelID,
					),
				);
			} catch (Failure) {
				TraceMark(
					"grpc-client",

					`stream-cancel-write:${String(Failure)}`,
				);
			}
		};

		Stream.OnEnd((Status, Message) => {
			if (DisposedSession) return;

			DisposedSession = true;

			const Error =
				Status === gRPCStatus.Ok
					? new gRPCError(
							gRPCStatus.Canceled,

							"gRPCChannelClient:stream-closed",
						)
					: new gRPCError(Status, Message);

			for (const [Identifier, Entry] of Pending) {
				Pending.delete(Identifier);

				ReleaseIdentifier(Entry.CorrelationID);

				Entry.Reject(Error);
			}

			Handlers.OnError?.(Error);

			if (SessionRef) Sessions.delete(SessionRef);
		});

		const Session: gRPCStreamSession = {
			get ChannelID() {
				return ChannelID;
			},

			Cancel: (CorrelationID) => {
				const Identifier = Identifiers.get(CorrelationID);

				if (Identifier === undefined || DisposedSession) return;

				WriteCancel(Identifier);
			},

			Call: async <T>(
				Method: string,

				Params: unknown = [],

				SessionOptions: gRPCCallOptions = {},
			): Promise<T> => {
				if (DisposedSession) {
					throw new gRPCError(
						gRPCStatus.Canceled,

						"gRPCChannelClient:stream-disposed",
					);
				}

				if (Pending.size >= gRPC_MAX_PENDING_REQUESTS) {
					throw new gRPCError(
						gRPCStatus.ResourceExhausted,

						`RendererService.OpenStream ${Method} refused: ${gRPC_MAX_PENDING_REQUESTS} pending requests`,
					);
				}

				const CorrelationID =
					SessionOptions.CorrelationID ?? NextCorrelationID();

				const RequestIdentifier = AcquireIdentifier(CorrelationID);

				const Body = EncodeGenericRequest({
					Method,

					Parameter: EncodeJSON(Params),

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
									EncodeEnvelopeRequest(Body, ChannelID),
								);
							}),

						(Reason) => {
							if (DisposedSession) return;

							WriteCancel(RequestIdentifier);

							TraceMark(
								"grpc-client",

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
						new gRPCError(
							gRPCStatus.Canceled,

							"gRPCChannelClient:stream-disposed",
						),
					);
				}

				Stream.Dispose();

				Sessions.delete(Session);
			},

			Notify: async (Method, Params = []) => {
				if (DisposedSession) {
					throw new gRPCError(
						gRPCStatus.Canceled,

						"gRPCChannelClient:stream-disposed",
					);
				}

				Stream.Write(
					EncodeEnvelopeNotification(
						EncodeGenericNotification({
							Method,

							Parameter: EncodeJSON(Params),
						}),

						ChannelID,
					),
				);
			},
		};

		SessionRef = Session;

		Sessions.add(Session);

		return Session;
	};

	const GetChannel = (ChannelName: string): gRPCChannel => {
		if (ChannelService === undefined) {
			if (ClientRef === undefined) {
				throw new Error("gRPCChannelClient:not-initialized");
			}

			// One channel implementation for both transports: the Tauri channel
			// bridge over the gRPC MountainDispatch keeps stubs, tiers, routing,
			// file-system shaping and listen reshaping in one place.
			ChannelService = new TauriMainProcessService(
				0,

				CreategRPCMountainDispatch(ClientRef),
			);
		}

		return ChannelService.getChannel(ChannelName) as unknown as gRPCChannel;
	};

	const Client: gRPCChannelClient = {
		Cancel,

		Call,

		CorrelationOf: (Identifier) => Correlations.get(Identifier),

		get Endpoint() {
			return Endpoint;
		},

		get ConnectionID() {
			return ConnectionID;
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
};
