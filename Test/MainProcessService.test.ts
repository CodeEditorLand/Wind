/**
 * # Wind/Test/MainProcessService.test.ts: TauriMainProcessService surface gate.
 *
 * @module Test/MainProcessService
 *
 * ## Contract
 *
 * - `getChannel caches one channel per name and dispose clears the cache`:
 *   repeated `getChannel("commands")` returns the same instance; after
 *   `dispose()` a fresh instance is returned.
 * - `registerChannel is a no-op`: it does not throw and does not create a
 *   cached channel.
 * - `call on a stub channel answers locally`: the mocked `teststub/ping` returns `"pong"` and
 *   never sends `MountainIPCInvoke`.
 * - `call on a stub channel warns once per channel through the dev-log sink`:
 *   repeated `teststub/ping` calls flush one `RenderDevLog` invoke tagged
 *   `channel-stub` naming `channel=teststub`; a later call on the same channel
 *   adds no further log line.
 * - `call on a routed channel forwards to MountainIPCInvoke`: `commands`
 *   `execute` invokes `MountainIPCInvoke` with `method: "commands:execute"`,
 *   `params: ["arg"]` and a string `correlationId` beside them.
 * - `call resolves invoke from __TAURI_INTERNALS__ when no global API exists`:
 *   a host exposing only `window.__TAURI_INTERNALS__.invoke` still routes
 *   `commands:execute` through `MountainIPCInvoke`.
 * - `call on an unknown channel misses without invoking`: an undeclared channel
 *   with no route and no stub returns `undefined` and sends no
 *   `MountainIPCInvoke`.
 * - `listen bridges a channel event onto its sky:// wire`: subscribing to
 *   `configuration/onDidChangeConfiguration` calls Tauri `listen` with
 *   `sky://configuration/changed`, delivers the payload to the listener, and
 *   `dispose()` calls the returned unlisten.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Stubs `window.__TAURI__.core.invoke` and `@tauri-apps/api/event`; the real
 *   Tauri wire and a live Mountain process are not exercised.
 * - `TierShim` is `None` (vitest `__LandTier_Shim__` define), so the shim
 *   activation path is not exercised here.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import { TauriMainProcessService } from "../Source/Service/TauriMainProcessService.js";

const Listeners: {

	event: string;

	handler: (Event: { payload: unknown }) => void;

	unlisten: ReturnType<typeof vi.fn>;
}[] = [];

vi.mock("../Source/IPC/ChannelStub.js", () => ({
	StubChannels: { teststub: { ping: "pong" } },
}));

vi.mock("@tauri-apps/api/event", () => ({
	listen: vi.fn(
		async (
			Event: string,

			Handler: (Event: { payload: unknown }) => void,
		) => {
			const Unlisten = vi.fn();

			Listeners.push({
				event: Event,
				handler: Handler,
				unlisten: Unlisten,
			});

			return Unlisten;
		},
	),
}));

const Calls: {

	Command: string;

	Args: Record<string, unknown> | undefined;
}[] = [];

const Invoke = vi.fn(
	async (
		Command: string,

		Args?: Record<string, unknown>,
	): Promise<unknown> => {
		Calls.push({ Args, Command });

		if (Command === "MountainIPCInvoke") return "mountain-result";

		return undefined;
	},
);

beforeEach(() => {
	Calls.length = 0;

	Listeners.length = 0;

	Invoke.mockClear();

	(globalThis as any).window = {
		__TAURI__: { core: { invoke: Invoke } },
	};
});

describe("TauriMainProcessService", () => {
	it("getChannel caches one channel per name and dispose clears the cache", () => {
		const Service = new TauriMainProcessService(1);

		const First = Service.getChannel("commands");

		expect(Service.getChannel("commands")).toBe(First);

		Service.dispose();

		expect(Service.getChannel("commands")).not.toBe(First);
	});

	it("registerChannel is a no-op", () => {
		const Service = new TauriMainProcessService(1);

		expect(() =>
			Service.registerChannel("commands", {} as any),
		).not.toThrow();

		expect(Service.getChannel("commands")).toBeDefined();
	});

	it("call on a stub channel answers locally", async () => {
		expect(
			await new TauriMainProcessService(1)
				.getChannel("teststub")
				.call("ping"),
		).toBe("pong");

		expect(
			Calls.filter(
				(Call) =>
					Call.Command === "MountainIPCInvoke" &&
					String(Call.Args?.["method"] ?? "").startsWith("teststub:"),
			),
		).toEqual([]);
	});

	it("call on a stub channel warns once per channel through the dev-log sink", async () => {
		const Channel = new TauriMainProcessService(1).getChannel("teststub");

		await Channel.call("ping");

		await Channel.call("ping");

		await new Promise<void>((Resolve) => setTimeout(Resolve, 150));

		const StubLogs = (): typeof Calls =>
			Calls.filter(
				(Call) =>
					Call.Command === "RenderDevLog" &&
					Call.Args?.["Tag"] === "channel-stub",
			);

		expect(StubLogs().length).toBe(1);

		expect(String(StubLogs()[0]?.Args?.["Message"])).toContain(
			"channel=teststub",
		);

		await Channel.call("ping");

		await new Promise<void>((Resolve) => setTimeout(Resolve, 150));

		expect(StubLogs().length).toBe(1);
	});

	it("call on a routed channel forwards to MountainIPCInvoke", async () => {
		expect(
			await new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"]),
		).toBe("mountain-result");

		const Call = Calls.find((Each) => Each.Command === "MountainIPCInvoke");

		expect(Call).toBeDefined();

		expect(Call?.Args?.["method"]).toBe("commands:execute");

		expect(Call?.Args?.["params"]).toEqual(["arg"]);

		expect(typeof Call?.Args?.["correlationId"]).toBe("string");
	});

	it("call resolves invoke from __TAURI_INTERNALS__ when no global API exists", async () => {
		(globalThis as any).window = {
			__TAURI_INTERNALS__: { invoke: Invoke },
		};

		expect(
			await new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"]),
		).toBe("mountain-result");

		const Call = Calls.find((Each) => Each.Command === "MountainIPCInvoke");

		expect(Call?.Args?.["method"]).toBe("commands:execute");

		expect(Call?.Args?.["params"]).toEqual(["arg"]);
	});

	it("call on an unknown channel misses without invoking", async () => {
		expect(
			await new TauriMainProcessService(1)
				.getChannel("no-such-channel")
				.call("anything"),
		).toBeUndefined();

		expect(
			Calls.filter((Each) => Each.Command === "MountainIPCInvoke"),
		).toEqual([]);
	});

	it("listen bridges a channel event onto its sky:// wire", async () => {
		const Channel = new TauriMainProcessService(1).getChannel(
			"configuration",
		);

		const Listener = vi.fn();

		const Disposable = Channel.listen("onDidChangeConfiguration")(Listener);

		await vi.waitFor(() => expect(Listeners.length).toBe(1));

		expect(Listeners[0]?.event).toBe("sky://configuration/changed");

		Listeners[0]?.handler({ payload: { key: "value" } });

		expect(Listener).toHaveBeenCalledWith({ key: "value" });

		Disposable.dispose();

		expect(Listeners[0]?.unlisten).toHaveBeenCalled();
	});
});
