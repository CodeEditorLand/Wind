/**
 * # Wind/Test/ExtensionHostPort.test.ts: real Cocoon extension-host port bridge
 *
 * ## Contract
 *
 * - `AcquireExtensionHostPort` drives Ready/Initialized locally, consumes the
 *   renderer's init-data frame without forwarding it to Cocoon, and forwards
 *   only post-handshake RPC frames to Mountain as
 *   `cocoon:extensionHostMessage`, one invoke at a time in arrival order;
 *   early Cocoon replies are queued until `Initialized` and then relayed in
 *   order.
 * - Non-extension-host Electron channels are left untouched.
 * - The retired handshake-only `__LAND_EXTHOST_SHIM__` marker is never set.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ResolveConfiguration = vi.fn();

vi.mock("../Source/Function/Install/Function/ResolveConfiguration.js", () => ({
	default: (...Args: unknown[]) => ResolveConfiguration(...Args),
}));

type FakePort = {

	postMessage: ReturnType<typeof vi.fn>;

	start: ReturnType<typeof vi.fn>;

	onmessage: ((Event: { data: unknown }) => void) | null;
};

const Channels: { port1: FakePort; port2: object }[] = [];

class FakeMessageChannel {

	port1: FakePort;

	port2: object = {};

	constructor() {
		this.port1 = {
			onmessage: null,

			postMessage: vi.fn(),

			start: vi.fn(),
		};

		Channels.push(this);
	}
}

/**
 * Builds one RPCProtocol request/notification frame:
 * type(1) + req(4) + rpcId(1) + methodLength(1) + method bytes.
 */
function RequestFrame(
	Method: string,

	Type: number = 1,

	RequestID: number = 1,
): Uint8Array {

	const MethodBytes = new TextEncoder().encode(Method);

	const Frame = new Uint8Array(7 + MethodBytes.length);

	Frame[0] = Type;

	Frame[1] = 0;

	Frame[2] = 0;

	Frame[3] = 0;

	Frame[4] = RequestID & 0xff;

	Frame[5] = 1; // rpcId

	Frame[6] = MethodBytes.length;

	Frame.set(MethodBytes, 7);

	return Frame;
}

beforeEach(() => {
	vi.resetModules();

	vi.useFakeTimers();

	Channels.length = 0;

	delete (globalThis as any).__LAND_EXTHOST_SHIM__;

	ResolveConfiguration.mockReset();

	ResolveConfiguration.mockResolvedValue({
		arch: "x64",

		platform: "win32",

		userEnv: {},

		zoomLevel: 0,
	});

	Object.defineProperty(globalThis, "navigator", {
		configurable: true,

		value: { platform: "Win32", userAgent: "Mozilla/5.0 Chrome/121.0.0.0" },

		writable: true,
	});

	Object.defineProperty(globalThis, "document", {
		configurable: true,

		value: { documentElement: { style: { setProperty: vi.fn() } } },

		writable: true,
	});
});

afterEach(() => {
	vi.useRealTimers();

	vi.unstubAllGlobals();
});

describe("Wind extension-host MessagePort bridge", () => {
	it("consumes init data locally, queues early replies, and forwards only post-handshake RPC frames", async () => {
		const Invoke = vi.fn(async () => undefined);

		const Listen = vi.fn(async () => vi.fn());

		const Window: any = {
			__TAURI__: {
				core: { invoke: Invoke },

				event: { listen: Listen },
			},

			postMessage: vi.fn(),
		};

		(globalThis as any).window = Window;

		vi.stubGlobal("MessageChannel", FakeMessageChannel as any);

		const { default: Install } =
			await import("../Source/Function/Install/Function/Install.js");

		await Install();

		const Channel = "vscode:startExtensionHostMessagePortResult";

		Window.vscode.ipcMessagePort.acquire(Channel, "nonce-1");

		expect(Channels).toHaveLength(1);

		const Port = Channels[0]!.port1;

		expect(Window.postMessage).toHaveBeenCalledWith("nonce-1", "*", [
			Channels[0]!.port2,
		]);

		expect(Port.start).toHaveBeenCalledTimes(1);

		const OnReply = Listen.mock.calls.find(
			([Registered]) => Registered === "cocoon:extensionHostReply",
		)?.[1] as unknown as (Event: { payload: { data: number[] } }) => void;

		expect(typeof OnReply).toBe("function");

		vi.advanceTimersByTime(50);

		expect(Port.postMessage).toHaveBeenCalledWith(new Uint8Array([2]));

		// Cocoon's ext host starts RPC independently, so a frame can arrive
		// before the renderer's init data has completed the handshake. It must
		// be queued, not posted ahead of `Initialized`.
		OnReply({ payload: { data: [9, 9] } });

		expect(Port.postMessage).toHaveBeenCalledTimes(1);

		// The renderer's init-data frame is consumed locally: it is not an RPC
		// frame and must never be forwarded to Cocoon's ext host.
		Port.onmessage?.({ data: new Uint8Array([10, 20, 30]) });

		expect(Invoke).not.toHaveBeenCalled();

		expect(Port.postMessage).toHaveBeenCalledWith(new Uint8Array([1]));

		// `Initialized` is posted before the queued reply is flushed.
		const Posted = Port.postMessage.mock.calls.map(([Value]) => Value);

		expect(Posted).toEqual([
			new Uint8Array([2]),

			new Uint8Array([1]),

			new Uint8Array([9, 9]),
		]);

		// Post-handshake renderer RPC frames flow through the same relay.
		Port.onmessage?.({ data: new Uint8Array([4, 5, 6]) });

		expect(Invoke).toHaveBeenCalledTimes(1);

		expect(Invoke).toHaveBeenLastCalledWith("MountainIPCInvoke", {
			// Typed provenance stamp: the renderer relay enters through Wind.
			Origin: "wind",

			method: "cocoon:extensionHostMessage",

			params: [
				{
					data: [4, 5, 6],

					responseChannel: Channel,
				},
			],
		});

		// Replies arriving after the handshake are delivered immediately and
		// are never echoed back to Cocoon as renderer RPC.
		OnReply({ payload: { data: [7, 8, 9] } });

		expect(Port.postMessage).toHaveBeenCalledWith(
			new Uint8Array([7, 8, 9]),
		);

		expect(Invoke).toHaveBeenCalledTimes(1);

		expect((globalThis as any).__LAND_EXTHOST_SHIM__).toBeUndefined();

		// Other Electron ports are not hijacked by the extension-host bridge.
		Window.vscode.ipcMessagePort.acquire(
			"vscode:createUtilityProcessWorkerMessageChannelResult",

			"nonce-2",
		);

		expect(Channels).toHaveLength(1);
	});

	it("forwards one frame at a time so a delta settles before the next request", async () => {
		const Resolvers: Array<() => void> = [];

		const Invoke = vi.fn(
			() =>
				new Promise<void>((Resolve) => {
					Resolvers.push(Resolve);
				}),
		);

		const Listen = vi.fn(async () => vi.fn());

		const Window: any = {
			__TAURI__: {
				core: { invoke: Invoke },

				event: { listen: Listen },
			},

			postMessage: vi.fn(),
		};

		(globalThis as any).window = Window;

		vi.stubGlobal("MessageChannel", FakeMessageChannel as any);

		const { default: Install } =
			await import("../Source/Function/Install/Function/Install.js");

		await Install();

		Window.vscode.ipcMessagePort.acquire(
			"vscode:startExtensionHostMessagePortResult",

			"nonce-ordered",
		);

		const Port = Channels[0]!.port1;

		vi.advanceTimersByTime(50);

		// Renderer init-data frame completes the local handshake.
		Port.onmessage?.({ data: new Uint8Array([10, 20, 30]) });

		const Flush = async (): Promise<void> => {
			for (let Index = 0; Index < 8; Index++) await Promise.resolve();
		};

		// First frame (e.g. $acceptDocumentsAndEditorsDelta) starts immediately.
		Port.onmessage?.({ data: new Uint8Array([4, 5]) });

		expect(Invoke).toHaveBeenCalledTimes(1);

		// Second frame (e.g. the language-feature request that needs the delta)
		// must wait until the first invoke settled.
		Port.onmessage?.({ data: new Uint8Array([6, 7]) });

		expect(Invoke).toHaveBeenCalledTimes(1);

		Resolvers[0]!();

		await Flush();

		expect(Invoke).toHaveBeenCalledTimes(2);

		expect(
			Invoke.mock.calls.map(
				([, Payload]) => (Payload as any).params[0].data,
			),
		).toEqual([
			[4, 5],

			[6, 7],
		]);

		Resolvers[1]!();

		await Flush();
	});

	it("forwards renderer requests ahead of queued replies and drops duplicate acknowledgements", async () => {
		const Resolvers: Array<() => void> = [];

		const Invoke = vi.fn(
			() =>
				new Promise<void>((Resolve) => {
					Resolvers.push(Resolve);
				}),
		);

		const Listen = vi.fn(async () => vi.fn());

		const Window: any = {
			__TAURI__: {
				core: { invoke: Invoke },

				event: { listen: Listen },
			},

			postMessage: vi.fn(),
		};

		(globalThis as any).window = Window;

		vi.stubGlobal("MessageChannel", FakeMessageChannel as any);

		const { default: Install } =
			await import("../Source/Function/Install/Function/Install.js");

		await Install();

		Window.vscode.ipcMessagePort.acquire(
			"vscode:startExtensionHostMessagePortResult",

			"nonce-priority",
		);

		const Port = Channels[0]!.port1;

		vi.advanceTimersByTime(50);

		// Renderer init-data frame completes the local handshake.
		Port.onmessage?.({ data: new Uint8Array([10, 20, 30]) });

		const Flush = async (): Promise<void> => {
			for (let Index = 0; Index < 8; Index++) await Promise.resolve();
		};

		const Sent = (): number[] =>
			Invoke.mock.calls.map(
				([, Payload]) => (Payload as any).params[0].data,
			);

		const DocumentDelta = RequestFrame(
			"$acceptDocumentsAndEditorsDelta",

			1,

			100,
		);

		const OtherRequest = RequestFrame("$executeCommand", 2, 101);

		// First frame is a renderer reply (ReplyOKEmpty = 7): it starts the
		// single in-flight invoke.
		Port.onmessage?.({ data: new Uint8Array([7, 1]) });

		expect(Invoke).toHaveBeenCalledTimes(1);

		// A renderer Acknowledged frame (type 5) duplicates the acknowledgement
		// Cocoon's RPCProtocol already sent to the ext host for the same
		// request: it is dropped and never consumes a relay slot.
		Port.onmessage?.({ data: new Uint8Array([5, 42]) });

		// Reply frames (ReplyOKJSON = 9, ReplyErrError = 11) queue normally.
		Port.onmessage?.({ data: new Uint8Array([9, 1]) });

		// A renderer state-delta notification must jump ahead of those replies.
		Port.onmessage?.({ data: DocumentDelta });

		Port.onmessage?.({ data: new Uint8Array([11, 1]) });

		// Another renderer request also belongs to the request lane and keeps
		// arrival order behind the document delta.
		Port.onmessage?.({ data: OtherRequest });

		expect(Invoke).toHaveBeenCalledTimes(1);

		// Drain every in-flight invoke; each settlement pumps the next frame.
		for (let Index = 0; Index < 5; Index++) {
			Resolvers[Index]?.();

			await Flush();
		}

		expect(Sent()).toEqual([
			[7, 1],

			Array.from(DocumentDelta),

			Array.from(OtherRequest),

			[9, 1],

			[11, 1],
		]);

		expect(Sent()).not.toContainEqual([5, 42]);
	});

	it("drains replies under continuous request traffic", async () => {
		const Resolvers: Array<() => void> = [];

		const Invoke = vi.fn(
			() =>
				new Promise<void>((Resolve) => {
					Resolvers.push(Resolve);
				}),
		);

		const Listen = vi.fn(async () => vi.fn());

		const Window: any = {
			__TAURI__: {
				core: { invoke: Invoke },

				event: { listen: Listen },
			},

			postMessage: vi.fn(),
		};

		(globalThis as any).window = Window;

		vi.stubGlobal("MessageChannel", FakeMessageChannel as any);

		const { default: Install } =
			await import("../Source/Function/Install/Function/Install.js");

		await Install();

		Window.vscode.ipcMessagePort.acquire(
			"vscode:startExtensionHostMessagePortResult",

			"nonce-fairness",
		);

		const Port = Channels[0]!.port1;

		vi.advanceTimersByTime(50);

		Port.onmessage?.({ data: new Uint8Array([10, 20, 30]) });

		const Flush = async (): Promise<void> => {
			for (let Index = 0; Index < 8; Index++) await Promise.resolve();
		};

		const Sent = (): number[][] =>
			Invoke.mock.calls.map(
				([, Payload]) => (Payload as any).params[0].data,
			);

		// Continuous request traffic (typing, editor state): 40 deltas, more
		// than the bounded priority burst so the fairness cap must engage.
		const Deltas: Uint8Array[] = [];

		for (let Index = 0; Index < 40; Index++) {
			Deltas.push(RequestFrame("$acceptModelChanged", 1, Index + 1));
		}

		// Three normal-lane reply frames (ReplyOKEmpty, ReplyOKJSON,
		// ReplyErrError). Acknowledged (5) frames are dropped, not queued.
		const Replies: number[][] = [
			[7, 1],

			[9, 2],

			[11, 3],
		];

		// The first delta starts the single in-flight invoke immediately.
		Port.onmessage?.({ data: Deltas[0]! });

		for (let Index = 1; Index < Deltas.length; Index++) {
			Port.onmessage?.({ data: Deltas[Index]! });
		}

		for (const Reply of Replies) {
			Port.onmessage?.({ data: new Uint8Array(Reply) });
		}

		expect(Invoke).toHaveBeenCalledTimes(1);

		// Drain the queue: each settled invoke pumps exactly one next frame.
		for (let Index = 0; Index < 43; Index++) {
			Resolvers[Index]?.();

			await Flush();
		}

		const Order = Sent();

		const Labels = Order.map((Frame) => {
			if (Frame[0] === 1 && Frame.length > 7) {
				const DeltaIndex = Deltas.findIndex(
					(Candidate) =>
						Candidate[4] === Frame[4] &&
						Candidate.length === Frame.length,
				);

				if (DeltaIndex >= 0) return `D${DeltaIndex}`;
			}

			return `R${Replies.findIndex(
				(Reply) => Reply[0] === Frame[0] && Reply[1] === Frame[1],
			)}`;
		});

		// All 40 deltas and all 3 normal frames are forwarded.
		expect(Order).toHaveLength(43);

		expect(Labels.filter((Label) => Label.startsWith("D"))).toHaveLength(
			40,
		);

		expect(Labels.filter((Label) => Label.startsWith("R"))).toEqual([
			"R0",

			"R1",

			"R2",
		]);

		// Bounded burst: after at most 32 request frames one normal reply frame
		// is sent while replies are waiting, so the reply lane never starves.
		const NormalPositions = Labels.map((Label, Position) =>
			Label.startsWith("R") ? Position : -1,
		).filter((Position) => Position >= 0);

		expect(NormalPositions[0]).toBeLessThanOrEqual(32);

		for (let Index = 1; Index < NormalPositions.length; Index++) {
			expect(
				NormalPositions[Index]! - NormalPositions[Index - 1]!,
			).toBeLessThanOrEqual(33);
		}

		// Deltas keep arrival order among themselves.
		expect(Labels.filter((Label) => Label.startsWith("D"))).toEqual(
			Deltas.map((_Unused, Index) => `D${Index}`),
		);
	});
});
