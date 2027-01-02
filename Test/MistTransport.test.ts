/**
 * # Wind/Test/MistTransport.test.ts: Mist WebSocket transport surface gate.
 *
 * @module Test/MistTransport
 *
 * ## Contract
 *
 * - `Initialize connects once with the secret in the URL and subprotocol`:
 *   `ws://127.0.0.1:<port>/?secret=<secret>` plus `[secret]` protocols; a second
 *   `Initialize` is ignored.
 * - `IsAvailable reflects socket readiness`: false before `onopen`, true after.
 * - `invoke round-trips a JSON-RPC reply`: sends `{ id, method, params }` and
 *   resolves with the matching `result`.
 * - `invoke rejects a JSON-RPC error reply` with the error string.
 * - `invoke rejects MistTimeoutError when the peer is silent` and rejects
 *   `MistWS: not connected` when unavailable.
 * - `notify sends a null-id notification` and is a no-op when unavailable.
 * - `ResetTransport reconnects to the configured target`.
 * - `_BackoffSteps` composes the generated Common Mist base/cap schedule
 *   (`[100, 200, 400, 1000, 2000, 5000]`) and `_DeadAfterMs` remains 30 s.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses a fake `WebSocket` global; no real socket or Cocoon peer is exercised.
 * - Each test resets the module registry so transport state starts fresh.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeSocket {
	static readonly CONNECTING = 0;

	static readonly OPEN = 1;

	static readonly CLOSING = 2;

	static readonly CLOSED = 3;

	static Instances: FakeSocket[] = [];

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

async function LoadTransport(): Promise<
	typeof import("../Source/Service/MistWebSocketTransport.js")
> {
	vi.resetModules();

	return import("../Source/Service/MistWebSocketTransport.js");
}

beforeEach(() => {
	FakeSocket.Instances = [];

	vi.spyOn(console, "warn").mockImplementation(() => {});

	(globalThis as any).WebSocket = FakeSocket;
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("Mist WebSocket transport", () => {
	it("Initialize connects once with the secret in the URL and subprotocol", async () => {
		const Mod = await LoadTransport();

		Mod.Initialize(9000, "s3cret");

		expect(FakeSocket.Instances.length).toBe(1);

		expect(FakeSocket.Instances[0]?.url).toBe(
			"ws://127.0.0.1:9000/?secret=s3cret",
		);

		expect(FakeSocket.Instances[0]?.protocols).toEqual(["s3cret"]);

		Mod.Initialize(9001, "other");

		expect(FakeSocket.Instances.length).toBe(1);
	});

	it("IsAvailable reflects socket readiness", async () => {
		const Mod = await LoadTransport();

		Mod.Initialize(9000, "s3cret");

		expect(Mod.IsAvailable()).toBe(false);

		FakeSocket.Instances[0]?.open();

		expect(Mod.IsAvailable()).toBe(true);
	});

	it("invoke round-trips a JSON-RPC reply", async () => {
		const Mod = await LoadTransport();

		Mod.Initialize(9000, "s3cret");

		const Socket = FakeSocket.Instances[0]!;

		Socket.open();

		const Pending = Mod.invoke("ping", [1, "a"], 1000);

		const Sent = JSON.parse(Socket.sent[0]!) as {
			id: number;

			method: string;

			params: unknown[];
		};

		expect(Sent.method).toBe("ping");

		expect(Sent.params).toEqual([1, "a"]);

		Socket.reply({ id: Sent.id, result: "pong" });

		await expect(Pending).resolves.toBe("pong");
	});

	it("invoke rejects a JSON-RPC error reply", async () => {
		const Mod = await LoadTransport();

		Mod.Initialize(9000, "s3cret");

		const Socket = FakeSocket.Instances[0]!;

		Socket.open();

		const Pending = Mod.invoke("boom", [], 1000);

		const Sent = JSON.parse(Socket.sent[0]!) as { id: number };

		Socket.reply({ error: "peer failed", id: Sent.id });

		await expect(Pending).rejects.toThrow("peer failed");
	});

	it("invoke rejects MistTimeoutError when the peer is silent", async () => {
		const Mod = await LoadTransport();

		Mod.Initialize(9000, "s3cret");

		FakeSocket.Instances[0]?.open();

		const Error = await Mod.invoke("silent", [], 20).catch(
			(Caught: unknown) => Caught,
		);

		expect(Error).toBeInstanceOf(Mod.MistTimeoutError);

		expect((Error as Error).message).toContain("silent");
	});

	it("invoke rejects when not connected", async () => {
		await expect(
			(await LoadTransport()).invoke("ping", [], 50),
		).rejects.toThrow("MistWS: not connected");
	});

	it("notify sends a null-id notification and is a no-op when unavailable", async () => {
		const Mod = await LoadTransport();

		Mod.notify("early", [1]);

		expect(FakeSocket.Instances.length).toBe(0);

		Mod.Initialize(9000, "s3cret");

		const Socket = FakeSocket.Instances[0]!;

		Socket.open();

		Mod.notify("changed", ["a"]);

		expect(JSON.parse(Socket.sent[0]!)).toEqual({
			id: null,

			method: "changed",

			params: ["a"],
		});
	});

	it("ResetTransport reconnects to the configured target", async () => {
		const Mod = await LoadTransport();

		Mod.Initialize(9000, "s3cret");

		FakeSocket.Instances[0]?.open();

		Mod.ResetTransport();

		expect(FakeSocket.Instances.length).toBe(2);

		expect(FakeSocket.Instances[1]?.url).toBe(
			"ws://127.0.0.1:9000/?secret=s3cret",
		);
	});

	it("uses the shared Common Mist base/cap reconnect schedule", async () => {
		const Steps = (
			await import(
				"../Source/Service/MistWebSocketTransport/Value/_BackoffSteps.js"
			)
		).default;

		const DeadAfterMs = (
			await import(
				"../Source/Service/MistWebSocketTransport/Value/_DeadAfterMs.js"
			)
		).default;

		expect([...Steps]).toEqual([
			100, 200, 400, 1_000, 2_000, 5_000,
		]);

		expect(DeadAfterMs).toBe(30_000);
	});
});
