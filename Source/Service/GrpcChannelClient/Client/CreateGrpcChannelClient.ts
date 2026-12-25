/** Build the RendererService client over the selected transport strategy. */

import CreateConnectWebTransport from "../Transport/CreateConnectWebTransport.js";

import CreateGrpcMountainDispatch from "../Dispatch/CreateGrpcMountainDispatch.js";

import CreateNativeH2Transport from "../Transport/CreateNativeH2Transport.js";

import DecodeJson from "../Support/DecodeJson.js";

import DecodeJsonValue from "../Support/DecodeJsonValue.js";

import EncodeJson from "../Support/EncodeJson.js";

import EnvValue from "../Endpoint/EnvValue.js";

import type GrpcCallOptions from "../Contract/Channel/GrpcCallOptions.js";

import type GrpcChannel from "../Contract/Channel/GrpcChannel.js";

import type GrpcChannelClient from "../Contract/Channel/GrpcChannelClient.js";

import type GrpcChannelClientOptions from "../Contract/Channel/GrpcChannelClientOptions.js";

import GrpcEndpoint from "../Endpoint/GrpcEndpoint.js";

import type GrpcRequestOptions from "../Contract/Transport/GrpcRequestOptions.js";

import type GrpcStreamHandlers from "../Contract/Channel/GrpcStreamHandlers.js";

import type GrpcStreamSession from "../Contract/Channel/GrpcStreamSession.js";

import type GrpcSubscription from "../Contract/Channel/GrpcSubscription.js";

import type GrpcWatchEvent from "../Contract/Channel/GrpcWatchEvent.js";

import HostGrpcValue from "../Endpoint/HostGrpcValue.js";

import InjectedValue from "../Endpoint/InjectedValue.js";

import NextGrpcConnectionID from "../Endpoint/NextGrpcConnectionID.js";

import RendererCallPath from "../Path/RendererCallPath.js";

import RendererCancelPath from "../Path/RendererCancelPath.js";

import RendererNotifyPath from "../Path/RendererNotifyPath.js";

import RendererOpenStreamPath from "../Path/RendererOpenStreamPath.js";

import RendererRpcError from "../Error/RendererRpcError.js";

import RendererWatchPath from "../Path/RendererWatchPath.js";

import ResolveGrpcStrategy from "../Endpoint/ResolveGrpcStrategy.js";

import _GrpcTrace from "../Support/_GrpcTrace.js";

import type { GenericResponse } from "../../../Transport/Codec.js";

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
	Frame,
	GrpcError,
	GrpcStatus,
} from "../../../Transport/Codec.js";

import {
	NextCorrelationID,
	RequestWithCancellation,
} from "../../Correlation.js";

import { TauriMainProcessService } from "../../TauriMainProcessService.js";

export default (Options: GrpcChannelClientOptions = {}): GrpcChannelClient => {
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
			const Reply = await Transport.Unary(
				RendererCancelPath,

				EncodeCancelOperation({
					RequestIdentifierToCancel: RequestIdentifier,
				}),

				{
					TimeoutMs: 5000,
				},
			);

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
		const Reply = await Transport.Unary(
			RendererNotifyPath,

			EncodeGenericNotification({
				Method,

				Parameter: EncodeJson(Params),
			}),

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

				Stream.Write(
					Frame(
						EncodeEnvelopeNotification(
							EncodeGenericNotification({
								Method,

								Parameter: EncodeJson(Params),
							}),

							ChannelId,
						),
					),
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
};
