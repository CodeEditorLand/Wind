/**
 * # Wind/Test/ExtensionHostPort.test.ts: real Cocoon extension-host port bridge
 *
 * ## Contract
 *
 * - `AcquireExtensionHostPort` drives Ready/Initialized and forwards every init
 *   and RPC frame to Mountain as `cocoon:extensionHostMessage`, then posts
 *   `cocoon:extensionHostReply` bytes back to the workbench port.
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
	it("forwards init and RPC frames and relays Cocoon replies", async () => {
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

		vi.advanceTimersByTime(50);

		expect(Port.postMessage).toHaveBeenCalledWith(new Uint8Array([2]));

		// First frame larger than one byte is VS Code's init data.
		Port.onmessage?.({ data: new Uint8Array([10, 20, 30]) });

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: "cocoon:extensionHostMessage",

			params: [
				{
					data: [10, 20, 30],

					responseChannel: Channel,
				},
			],
		});

		expect(Port.postMessage).toHaveBeenCalledWith(new Uint8Array([1]));

		// Post-handshake RPC frames keep flowing through the same relay.
		Port.onmessage?.({ data: new Uint8Array([4, 5, 6]) });

		expect(Invoke).toHaveBeenCalledTimes(2);

		expect(Invoke).toHaveBeenLastCalledWith("MountainIPCInvoke", {
			method: "cocoon:extensionHostMessage",

			params: [
				{
					data: [4, 5, 6],

					responseChannel: Channel,
				},
			],
		});

		await vi.waitFor(() =>
			expect(
				Listen.mock.calls.some(
					([Channel]) => Channel === "cocoon:extensionHostReply",
				),
			).toBe(true),
		);

		const ReplyCall = Listen.mock.calls.find(
			([Channel]) => Channel === "cocoon:extensionHostReply",
		);

		const OnReply = ReplyCall?.[1] as unknown as (Event: {
			payload: { data: number[] };
		}) => void;

		OnReply({ payload: { data: [7, 8, 9] } });

		expect(Port.postMessage).toHaveBeenCalledWith(
			new Uint8Array([7, 8, 9]),
		);

		expect((globalThis as any).__LAND_EXTHOST_SHIM__).toBeUndefined();

		// Other Electron ports are not hijacked by the extension-host bridge.
		Window.vscode.ipcMessagePort.acquire(
			"vscode:createUtilityProcessWorkerMessageChannelResult",

			"nonce-2",
		);

		expect(Channels).toHaveLength(1);
	});
});
