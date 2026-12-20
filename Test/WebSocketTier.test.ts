/**
 * # Wind/Test/WebSocketTier.test.ts: WebSocket/Mist renderer tier dispatch gate.
 *
 * @module Test/WebSocketTier
 *
 * ## Contract
 *
 * - `TierWebSocket=Mist with a WebSocket-served subsystem dispatches through MistWS`:
 *   with `globalThis.__LandTiers = { Tasks: "WebSocket", WebSocket: "Mist" }`
 *   and `InitializeWebSocket(port, secret)` connected to a fake WebSocket, a
 *   `tasks/run` call sends a Mist JSON-RPC frame `{ id, method: "tasks:run", params }`
 *   and resolves the peer's `result`.
 * - `a Mist send failure falls back to Mountain when TierIPC is not Node`:
 *   when the WebSocket `send` throws, the same call falls through to
 *   `MountainIPCInvoke` with `method: "tasks:run"` and returns its result.
 * - `a Mist failure propagates when TierIPC is Node`: with `IPC: "Node"` the
 *   Mist error rejects instead of re-dispatching to Mountain.
 * - `TierWebSocket=Disabled keeps the WebSocket tier off`: a `Tasks=WebSocket`
 *   subsystem with the default `WebSocket=Disabled` goes straight to
 *   `MountainIPCInvoke`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a fake `WebSocket` global and a mocked Tauri invoke; no live Mist or
 *   Mountain process is exercised. `InitializeWebSocket` connects to
 *   `ws://127.0.0.1:<port>/?secret=<secret>` with `[secret]` subprotocol
 *   (covered in `Test/MistTransport.test.ts`).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeSocket {

	static readonly CONNECTING = 0;

	static readonly OPEN = 1;

	static readonly CLOSING = 2;

	static readonly CLOSED = 3;

	static Instances: FakeSocket[] = [];

	static ThrowOnSend = false;

	readyState = FakeSocket.CONNECTING;

	sent: string[] = [];

	onopen?: () => void;

	onmessage?: (Event: { data: string }) => void;

	onclose?: () => void;

	onerror?: () => void;

	constructor(
		readonly url: string,

		readonly protocols?: string[],
	) {
		FakeSocket.Instances.push(this);
	}

	send(Data: string): void {
		if (FakeSocket.ThrowOnSend) throw new Error("send failed");

		this.sent.push(Data);
	}

	open(): void {
		this.readyState = FakeSocket.OPEN;

		this.onopen?.();
	}

	reply(Envelope: unknown): void {
		this.onmessage?.({ data: JSON.stringify(Envelope) });
	}

	close(): void {
		this.readyState = FakeSocket.CLOSED;

		this.onclose?.();
	}
}

const Invoke = vi.fn(
	async (
		Command: string,

		Args?: Record<string, unknown>,
	): Promise<unknown> => {
		if (Command !== "MountainIPCInvoke") return undefined;

		if (Args?.["method"] === "tasks:run") return "mountain-result";

		return undefined;
	},
);

async function LoadService(
	Tiers: Record<string, string>,
): Promise<typeof import("../Source/Service/TauriMainProcessService.js")> {

	(globalThis as any).__LandTiers = Tiers;

	vi.resetModules();

	return import("../Source/Service/TauriMainProcessService.js");
}

beforeEach(() => {
	FakeSocket.Instances = [];

	FakeSocket.ThrowOnSend = false;

	Invoke.mockClear();

	(globalThis as any).WebSocket = FakeSocket;

	(globalThis as any).window = {
		__TAURI__: { core: { invoke: Invoke } },
	};
});

afterEach(() => {
	delete (globalThis as any).__LandTiers;

	delete (globalThis as any).WebSocket;

	vi.restoreAllMocks();
});

describe("Wind WebSocket/Mist tier", () => {
	it("TierWebSocket=Mist with a WebSocket-served subsystem dispatches through MistWS", async () => {
		const Mod = await LoadService({
			Tasks: "WebSocket",

			WebSocket: "Mist",
		});

		Mod.InitializeWebSocket(9100, "s3cret");

		const Socket = FakeSocket.Instances[0]!;

		Socket.open();

		const Service = new Mod.TauriMainProcessService(1);

		const Pending = Service.getChannel("tasks").call("run", ["arg"]);

		const Frame = JSON.parse(Socket.sent[0]!) as {
			id: number;

			method: string;

			params: unknown[];
		};

		expect(Frame.method).toBe("tasks:run");

		expect(Frame.params).toEqual(["arg"]);

		Socket.reply({ id: Frame.id, result: "ws-result" });

		await expect(Pending).resolves.toBe("ws-result");

		expect(
			Invoke.mock.calls.filter(
				([Command]) => Command === "MountainIPCInvoke",
			),
		).toEqual([]);
	});

	it("a Mist send failure falls back to Mountain when TierIPC is not Node", async () => {
		const Mod = await LoadService({
			IPC: "Mountain",

			Tasks: "WebSocket",

			WebSocket: "Mist",
		});

		Mod.InitializeWebSocket(9100, "s3cret");

		const Socket = FakeSocket.Instances[0]!;

		Socket.open();

		FakeSocket.ThrowOnSend = true;

		const Service = new Mod.TauriMainProcessService(1);

		await expect(
			Service.getChannel("tasks").call("run", ["arg"]),
		).resolves.toBe("mountain-result");

		const MountainCall = Invoke.mock.calls.find(
			([Command, Args]) =>
				Command === "MountainIPCInvoke" &&
				(Args as Record<string, unknown>)?.["method"] === "tasks:run",
		);

		expect(MountainCall).toBeDefined();
	});

	it("a Mist failure propagates when TierIPC is Node", async () => {
		const Mod = await LoadService({
			IPC: "Node",

			Tasks: "WebSocket",

			WebSocket: "Mist",
		});

		Mod.InitializeWebSocket(9100, "s3cret");

		const Socket = FakeSocket.Instances[0]!;

		Socket.open();

		FakeSocket.ThrowOnSend = true;

		const Service = new Mod.TauriMainProcessService(1);

		await expect(
			Service.getChannel("tasks").call("run", ["arg"]),
		).rejects.toThrow(/send failed/);
	});

	it("TierWebSocket=Disabled keeps the WebSocket tier off", async () => {
		const Mod = await LoadService({
			Tasks: "WebSocket",
		});

		Mod.InitializeWebSocket(9100, "s3cret");

		FakeSocket.Instances[0]?.open();

		const Service = new Mod.TauriMainProcessService(1);

		await expect(
			Service.getChannel("tasks").call("run", ["arg"]),
		).resolves.toBe("mountain-result");

		expect(FakeSocket.Instances[0]?.sent).toEqual([]);
	});
});
