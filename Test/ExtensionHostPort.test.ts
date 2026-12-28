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
});
