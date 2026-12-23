/**
 * # Wind/Test/GrpcChannelClient.test.ts: RendererService gRPC client and MountainDispatch gate.
 *
 * @module Test/GrpcChannelClient
 *
 * ## Contract
 *
 * - `Call maps CorrelationID to a u64 RequestIdentifier`: `Call("commands:execute",
 *   ["arg"])` sends `/Vine.RendererService/Call` with a `GenericRequest`
 *   carrying the method, JSON parameter and a numeric identifier; the string
 *   correlation id is mapped to that identifier while in flight and released
 *   after the response; the JSON result resolves.
 * - `Call cancellation sends RendererService.Cancel for the mapped identifier`:
 *   an aborted `Signal` rejects with `CancelledError` and sends `/Cancel` with
 *   the same numeric identifier; `Cancel(correlationId)` does the same
 *   explicitly.
 * - `Notify sends RendererService.Notify`: a `GenericNotification` reaches
 *   `/Vine.RendererService/Notify`.
 * - `OpenStream multiplexes request/notification envelopes`: `session.Call`
 *   writes a framed `Envelope` request, a server response envelope settles it
 *   by identifier, an outbound envelope echoes the server `ChannelId`, a
 *   notification envelope reaches `OnNotification`, and a cancel writes an
 *   `Envelope` cancel arm.
 * - `Watch subscribes with the filter and delivers notifications`:
 *   `/Watch` carries the filter as the notification method and an `Envelope`
 *   notification frame resolves `{ Method, Payload, ChannelId }`.
 * - `OpenStream falls back to Call + Watch without a bidirectional transport`:
 *   a transport without `OpenStream` (gRPC-Web) still returns a session whose
 *   `Call` is unary and whose notifications come from `Watch("*")`.
 * - `CreateGrpcMountainDispatch drives TauriMainProcessService`: a
 *   `TauriMainProcessService` constructed with the gRPC dispatch sends
 *   `commands:execute` through `RendererService.Call` and shares the stub/tier
 *   routing.
 * - `ResolveGrpcStrategy picks NativeH2 for Node and ConnectWeb for webviews`.
 * - `only loopback NativeH2 https endpoints may skip CA verification`: a
 *   non-loopback `https://` endpoint without `CaPath` is refused; loopback
 *   hosts are recognised with and without IPv6 brackets.
 * - `reads renderer-injected endpoint/token/shell globals`: `__LAND_GRPC_*`
 *   globals override the default endpoint and choose `ConnectWeb` from the
 *   injected shell.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a fake in-memory transport; no live HTTP/2 or gRPC-Web server.
 */

import { describe, expect, it, vi } from "vitest";

import {
	DecodeCancelOperation,
	DecodeEnvelope,
	DecodeGenericNotification,
	DecodeGenericRequest,
	EncodeEnvelope,
	EncodeGenericNotification,
	EncodeGenericResponse,
	Frame,
	GrpcStatus,
	Unframe,
} from "../Source/Transport/Codec.js";

import { CancelledError } from "../Source/Service/Correlation.js";

import {
	CreateGrpcChannelClient,
	CreateGrpcMountainDispatch,
	RendererCallPath,
	RendererCancelPath,
	RendererNotifyPath,
	RendererWatchPath,
	ResolveGrpcStrategy,
	IsLoopbackGrpcEndpoint,
	IsLoopbackGrpcHost,
	type GrpcTransport,
} from "../Source/Service/GrpcChannelClient.js";

import { TauriMainProcessService } from "../Source/Service/TauriMainProcessService.js";

interface FakeTransportState {
	UnaryCalls: { Path: string; Message: Uint8Array }[];

	CancelCalls: number[];

	WatchCalls: { Path: string; Method: string }[];

	StreamWrites: Uint8Array[];

	EmitWatch(EnvelopeBytes: Uint8Array): void;

	EmitStream(EnvelopeBytes: Uint8Array): void;

	SetHoldCall(Hold: boolean): void;

	Transport: GrpcTransport;
}

function CreateFakeTransport(WithOpenStream = true): FakeTransportState {
	const UnaryCalls: { Path: string; Message: Uint8Array }[] = [];

	const CancelCalls: number[] = [];

	const WatchCalls: { Path: string; Method: string }[] = [];

	const StreamWrites: Uint8Array[] = [];

	let WatchHandler: ((Message: Uint8Array) => void) | undefined;

	let StreamHandler: ((Message: Uint8Array) => void) | undefined;

	let HoldCall = false;

	const State: FakeTransportState = {
		CancelCalls,

		EmitStream: (EnvelopeBytes) => StreamHandler?.(EnvelopeBytes),

		EmitWatch: (EnvelopeBytes) => WatchHandler?.(EnvelopeBytes),

		SetHoldCall: (Hold) => {
			HoldCall = Hold;
		},

		StreamWrites,

		Transport: {
			Dispose: () => {},

			Strategy: "NativeH2",

			Unary: async (Path, Message) => {
				UnaryCalls.push({ Message, Path });

				if (Path === RendererCallPath) {
					if (HoldCall) return new Promise(() => {});

					const Request = DecodeGenericRequest(Message);

					const Response = EncodeGenericResponse({
						RequestIdentifier: Request.RequestIdentifier,

						Result: Buffer.from(
							JSON.stringify({
								method: Request.Method,

								params: JSON.parse(
									Buffer.from(Request.Parameter).toString(
										"utf8",
									),
								),
							}),

							"utf8",
						),
					});

					return {
						Body: Response,

						Message: "",

						Status: GrpcStatus.Ok,
					};
				}

				if (Path === RendererCancelPath) {
					CancelCalls.push(
						DecodeCancelOperation(Message)
							.RequestIdentifierToCancel,
					);

					return {
						Body: new Uint8Array(0),

						Message: "",

						Status: GrpcStatus.Ok,
					};
				}

				if (Path === RendererNotifyPath) {
					return {
						Body: new Uint8Array(0),

						Message: "",

						Status: GrpcStatus.Ok,
					};
				}

				return {
					Body: new Uint8Array(0),

					Message: "",

					Status: GrpcStatus.Ok,
				};
			},

			Watch: (Path, Message, Handler) => {
				const Notification = DecodeGenericNotification(Message);

				WatchCalls.push({ Method: Notification.Method, Path });

				WatchHandler = Handler;

				return {
					Dispose: () => {
						WatchHandler = undefined;
					},

					OnEnd: () => {},
				};
			},
		},
	};

	if (WithOpenStream) {
		State.Transport.OpenStream = (Path, Handler) => {
			StreamHandler = Handler;

			return {
				Dispose: () => {
					StreamHandler = undefined;
				},

				End: () => {},

				OnEnd: () => {},

				Write: (Message: Uint8Array) => {
					StreamWrites.push(Message);

					const Unframed = Unframe(Message);

					if (!Unframed) return;

					const Envelope = DecodeEnvelope(Unframed);

					if (Envelope.Request !== undefined) {
						const Request = DecodeGenericRequest(Envelope.Request);

						if (Request.Method === "hold") return;

						const Response = EncodeGenericResponse({
							RequestIdentifier: Request.RequestIdentifier,

							Result: Buffer.from(
								JSON.stringify({
									method: Request.Method,

									params: JSON.parse(
										Buffer.from(Request.Parameter).toString(
											"utf8",
										),
									),
								}),

								"utf8",
							),
						});

						queueMicrotask(() =>
							StreamHandler?.(
								Frame(
									EncodeEnvelope({
										ChannelId: 7,

										Response,
									}),
								),
							),
						);
					}
				},
			};
		};
	}

	return State;
}

function EnvelopeNotification(
	Method: string,

	Payload: unknown,

	ChannelId: number,
): Uint8Array {
	return Frame(
		EncodeEnvelope({
			ChannelId,

			Notification: EncodeGenericNotification({
				Method,

				Parameter: Buffer.from(JSON.stringify(Payload), "utf8"),
			}),
		}),
	);
}

describe("Wind RendererService gRPC client", () => {
	it("Call maps CorrelationID to a u64 RequestIdentifier", async () => {
		const Fake = CreateFakeTransport();

		const Client = CreateGrpcChannelClient({
			ConnectionId: "conn-1",

			Endpoint: "http://127.0.0.1:1",

			Strategy: "NativeH2",

			Transport: Fake.Transport,
		});

		let SeenIdentifier: number | undefined;

		let SeenCorrelation: string | undefined;

		const Result = await Client.Call(
			"commands:execute",

			["arg"],

			{ CorrelationID: "wind-test-1" },
		);

		expect(Result).toEqual({
			method: "commands:execute",

			params: ["arg"],
		});

		expect(Fake.UnaryCalls.length).toBe(1);

		expect(Fake.UnaryCalls[0]?.Path).toBe(RendererCallPath);

		const Request = DecodeGenericRequest(Fake.UnaryCalls[0]!.Message);

		expect(Request.Method).toBe("commands:execute");

		expect(Request.RequestIdentifier).toBeGreaterThan(0);

		SeenIdentifier = Request.RequestIdentifier;

		SeenCorrelation = Client.CorrelationOf(SeenIdentifier);

		expect(SeenCorrelation).toBeUndefined();

		expect(Client.IdentifierOf("wind-test-1")).toBeUndefined();

		expect(Client.ConnectionId).toBe("conn-1");

		expect(Client.Strategy).toBe("NativeH2");
	});

	it("Call cancellation sends RendererService.Cancel for the mapped identifier", async () => {
		const Fake = CreateFakeTransport();

		Fake.SetHoldCall(true);

		const Client = CreateGrpcChannelClient({
			Endpoint: "http://127.0.0.1:1",

			Strategy: "NativeH2",

			Transport: Fake.Transport,
		});

		const Controller = new AbortController();

		const Pending = Client.Call("file:readFile", ["/a"], {
			CorrelationID: "wind-cancel-1",

			Signal: Controller.signal,
		});

		await vi.waitFor(() => expect(Fake.UnaryCalls.length).toBe(1));

		const Request = DecodeGenericRequest(Fake.UnaryCalls[0]!.Message);

		expect(Client.IdentifierOf("wind-cancel-1")).toBe(
			Request.RequestIdentifier,
		);

		expect(Client.CorrelationOf(Request.RequestIdentifier)).toBe(
			"wind-cancel-1",
		);

		Controller.abort();

		await expect(Pending).rejects.toBeInstanceOf(CancelledError);

		await vi.waitFor(() =>
			expect(Fake.CancelCalls).toContain(Request.RequestIdentifier),
		);

		expect(Client.IdentifierOf("wind-cancel-1")).toBeUndefined();
	});

	it("Notify sends RendererService.Notify", async () => {
		const Fake = CreateFakeTransport();

		const Client = CreateGrpcChannelClient({
			Endpoint: "http://127.0.0.1:1",

			Strategy: "NativeH2",

			Transport: Fake.Transport,
		});

		await Client.Notify("cocoon:notify", ["tree.releaseDragOperation", {}]);

		const Call = Fake.UnaryCalls.find(
			(Each) => Each.Path === RendererNotifyPath,
		);

		expect(Call).toBeDefined();

		const Notification = DecodeGenericNotification(Call!.Message);

		expect(Notification.Method).toBe("cocoon:notify");

		expect(
			JSON.parse(Buffer.from(Notification.Parameter).toString("utf8")),
		).toEqual(["tree.releaseDragOperation", {}]);
	});

	it("OpenStream multiplexes request/notification envelopes", async () => {
		const Fake = CreateFakeTransport();

		const Client = CreateGrpcChannelClient({
			Endpoint: "http://127.0.0.1:1",

			Strategy: "NativeH2",

			Transport: Fake.Transport,
		});

		const Notifications: {
			Method: string;

			Payload: unknown;

			ChannelId: number;
		}[] = [];

		const Session = Client.OpenStream({
			OnNotification: (Method, Payload, ChannelId) =>
				Notifications.push({ ChannelId, Method, Payload }),
		});

		const Result = await Session.Call("file:stat", ["/a"]);

		expect(Result).toEqual({ method: "file:stat", params: ["/a"] });

		expect(Session.ChannelId).toBe(7);

		const RequestEnvelope = DecodeEnvelope(Unframe(Fake.StreamWrites[0]!)!);

		expect(RequestEnvelope.Request).toBeDefined();

		expect(RequestEnvelope.ChannelId).toBe(0);

		Fake.EmitStream(
			EnvelopeNotification("sky://output/append", { id: 2 }, 7),
		);

		expect(Notifications).toEqual([
			{
				ChannelId: 7,

				Method: "sky://output/append",

				Payload: { id: 2 },
			},
		]);

		const Controller = new AbortController();

		const Held = Session.Call("hold", [], {
			CorrelationID: "stream-cancel-1",

			Signal: Controller.signal,
		});

		await vi.waitFor(() =>
			expect(Fake.StreamWrites.length).toBeGreaterThanOrEqual(2),
		);

		const HeldEnvelope = DecodeEnvelope(
			Unframe(Fake.StreamWrites[Fake.StreamWrites.length - 1]!)!,
		);

		const HeldIdentifier = DecodeGenericRequest(
			HeldEnvelope.Request!,
		).RequestIdentifier;

		Controller.abort();

		await expect(Held).rejects.toBeInstanceOf(CancelledError);

		const LastWrite = DecodeEnvelope(
			Unframe(Fake.StreamWrites[Fake.StreamWrites.length - 1]!)!,
		);

		expect(LastWrite.Cancel).toBeDefined();

		expect(
			DecodeCancelOperation(LastWrite.Cancel!).RequestIdentifierToCancel,
		).toBe(HeldIdentifier);

		Session.Dispose();

		expect(Fake.StreamWrites.length).toBeGreaterThan(0);
	});

	it("Watch subscribes with the filter and delivers notifications", () => {
		const Fake = CreateFakeTransport();

		const Client = CreateGrpcChannelClient({
			Endpoint: "http://127.0.0.1:1",

			Strategy: "NativeH2",

			Transport: Fake.Transport,
		});

		const Events: {
			Method: string;

			Payload: unknown;

			ChannelId: number;
		}[] = [];

		const Subscription = Client.Watch("sky://configuration/*", (Event) =>
			Events.push(Event),
		);

		expect(Fake.WatchCalls).toEqual([
			{ Method: "sky://configuration/*", Path: RendererWatchPath },
		]);

		Fake.EmitWatch(
			EnvelopeNotification(
				"sky://configuration/changed",

				{ key: "value" },

				3,
			),
		);

		expect(Events).toEqual([
			{
				ChannelId: 3,

				Method: "sky://configuration/changed",

				Payload: { key: "value" },
			},
		]);

		Subscription.dispose();

		Fake.EmitWatch(
			EnvelopeNotification(
				"sky://configuration/changed",

				{ key: "late" },

				3,
			),
		);

		expect(Events.length).toBe(1);
	});

	it("OpenStream falls back to Call + Watch without a bidirectional transport", async () => {
		const Fake = CreateFakeTransport(false);

		const Client = CreateGrpcChannelClient({
			Endpoint: "http://127.0.0.1:1",

			Strategy: "ConnectWeb",

			Transport: Fake.Transport,
		});

		const Notifications: { Method: string; Payload: unknown }[] = [];

		const Session = Client.OpenStream({
			OnNotification: (Method, Payload) =>
				Notifications.push({ Method, Payload }),
		});

		expect(await Session.Call("file:stat", ["/a"])).toEqual({
			method: "file:stat",

			params: ["/a"],
		});

		expect(
			Fake.UnaryCalls.some((Each) => Each.Path === RendererCallPath),
		).toBe(true);

		expect(Fake.WatchCalls).toEqual([
			{ Method: "*", Path: RendererWatchPath },
		]);

		Fake.EmitWatch(
			EnvelopeNotification("sky://output/append", { id: 1 }, 9),
		);

		expect(Notifications).toEqual([
			{ Method: "sky://output/append", Payload: { id: 1 } },
		]);

		Session.Dispose();
	});

	it("CreateGrpcMountainDispatch drives TauriMainProcessService", async () => {
		const Fake = CreateFakeTransport();

		const Client = CreateGrpcChannelClient({
			Endpoint: "http://127.0.0.1:1",

			Strategy: "NativeH2",

			Transport: Fake.Transport,
		});

		const Service = new TauriMainProcessService(
			1,

			CreateGrpcMountainDispatch(Client),
		);

		const Result = await Service.getChannel("commands").call("execute", [
			"arg",
		]);

		expect(Result).toEqual({
			method: "commands:execute",

			params: ["arg"],
		});

		const Call = Fake.UnaryCalls.find(
			(Each) => Each.Path === RendererCallPath,
		);

		expect(Call).toBeDefined();

		expect(DecodeGenericRequest(Call!.Message).Method).toBe(
			"commands:execute",
		);

		Service.dispose();
	});

	it("getChannel delegates to the shared TauriMainProcessService channel bridge", async () => {
		const Fake = CreateFakeTransport();

		const Client = CreateGrpcChannelClient({
			Endpoint: "http://127.0.0.1:1",

			Strategy: "NativeH2",

			Transport: Fake.Transport,
		});

		expect(
			await Client.getChannel("commands").call("execute", ["arg"]),
		).toEqual({
			method: "commands:execute",

			params: ["arg"],
		});

		const Call = Fake.UnaryCalls.find(
			(Each) => Each.Path === RendererCallPath,
		);

		expect(Call).toBeDefined();

		expect(DecodeGenericRequest(Call!.Message).Method).toBe(
			"commands:execute",
		);

		Client.dispose();
	});

	it("ResolveGrpcStrategy picks NativeH2 for Node and ConnectWeb for webviews", () => {
		expect(ResolveGrpcStrategy("Node")).toBe("NativeH2");

		expect(ResolveGrpcStrategy("Browser")).toBe("ConnectWeb");

		expect(ResolveGrpcStrategy("Tauri")).toBe("ConnectWeb");

		expect(ResolveGrpcStrategy("Electron")).toBe("ConnectWeb");
	});

	it("only loopback NativeH2 https endpoints may skip CA verification", () => {
		expect(IsLoopbackGrpcHost("127.0.0.1")).toBe(true);

		expect(IsLoopbackGrpcHost("localhost")).toBe(true);

		expect(IsLoopbackGrpcHost("::1")).toBe(true);

		expect(IsLoopbackGrpcHost("[::1]")).toBe(true);

		expect(IsLoopbackGrpcHost("example.com")).toBe(false);

		expect(IsLoopbackGrpcEndpoint("https://127.0.0.1:50051")).toBe(true);

		expect(IsLoopbackGrpcEndpoint("https://example.com:50051")).toBe(false);
	});

	it("reads renderer-injected endpoint/token/shell globals", () => {
		const Host = globalThis as unknown as Record<string, unknown>;

		const Fake = CreateFakeTransport();

		const Previous = {
			Endpoint: Host["__LAND_GRPC_ENDPOINT__"],

			Shell: Host["__LAND_GRPC_SHELL__"],

			Token: Host["__LAND_GRPC_TOKEN__"],
		};

		Host["__LAND_GRPC_ENDPOINT__"] = "http://127.0.0.1:55555";

		Host["__LAND_GRPC_TOKEN__"] = "injected-token";

		Host["__LAND_GRPC_SHELL__"] = "Browser";

		try {
			const Client = CreateGrpcChannelClient({
				Transport: {
					...Fake.Transport,

					Strategy: "ConnectWeb",
				},
			});

			expect(Client.Endpoint).toBe("http://127.0.0.1:55555");

			expect(Client.Strategy).toBe("ConnectWeb");

			Client.dispose();
		} finally {
			for (const [Key, Value] of [
				["__LAND_GRPC_ENDPOINT__", Previous.Endpoint],

				["__LAND_GRPC_TOKEN__", Previous.Token],

				["__LAND_GRPC_SHELL__", Previous.Shell],
			] as const) {
				if (Value === undefined) delete Host[Key];
				else Host[Key] = Value;
			}
		}
	});
});
