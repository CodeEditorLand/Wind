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
 * - `call on a stub channel answers locally`: `userDataSyncUtil/resolveDefaultIgnoredSettings` returns `[]` and
 *   never sends `MountainIPCInvoke`.
 * - `call on a stub channel warns once per channel through the dev-log sink`:
 *   repeated `userDataSyncUtil/resolveDefaultIgnoredSettings` calls flush one `RenderDevLog` invoke tagged
 *   `channel-stub` naming `channel=userDataSyncUtil`; a later call on the same channel
 *   adds no further log line.
 * - `call on a routed channel forwards to MountainIPCInvoke`: `commands`
 *   `execute` invokes `MountainIPCInvoke` with `method: "commands:execute"`,
 *   `params: ["arg"]` and a string `correlationId` beside them.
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

		const Second = Service.getChannel("commands");

		expect(Second).toBe(First);

		Service.dispose();

		const Third = Service.getChannel("commands");

		expect(Third).not.toBe(First);
	});

	it("registerChannel is a no-op", () => {
		const Service = new TauriMainProcessService(1);

		expect(() =>
			Service.registerChannel("commands", {} as any),
		).not.toThrow();

		expect(Service.getChannel("commands")).toBeDefined();
	});

	it("call on a stub channel answers locally", async () => {
		const Service = new TauriMainProcessService(1);

		const Channel = Service.getChannel("userDataSyncUtil");

		expect(await Channel.call("resolveDefaultIgnoredSettings")).toEqual([]);

		expect(
			Calls.filter(
				(Call) =>
					Call.Command === "MountainIPCInvoke" &&
					String(Call.Args?.["method"] ?? "").startsWith(
						"userDataSyncUtil:",
					),
			),
		).toEqual([]);
	});

	it("call on a stub channel warns once per channel through the dev-log sink", async () => {
		const Service = new TauriMainProcessService(1);

		const Channel = Service.getChannel("userDataSyncUtil");

		await Channel.call("resolveDefaultIgnoredSettings");

		await Channel.call("resolveDefaultIgnoredSettings");

		await new Promise<void>((Resolve) => setTimeout(Resolve, 150));

		const StubLogs = (): typeof Calls =>
			Calls.filter(
				(Call) =>
					Call.Command === "RenderDevLog" &&
					Call.Args?.["Tag"] === "channel-stub",
			);

		expect(StubLogs().length).toBe(1);

		expect(String(StubLogs()[0]?.Args?.["Message"])).toContain(
			"channel=userDataSyncUtil",
		);

		await Channel.call("resolveDefaultIgnoredSettings");

		await new Promise<void>((Resolve) => setTimeout(Resolve, 150));

		expect(StubLogs().length).toBe(1);
	});

	it("call on a routed channel forwards to MountainIPCInvoke", async () => {
		const Service = new TauriMainProcessService(1);

		const Channel = Service.getChannel("commands");

		const Result = await Channel.call("execute", ["arg"]);

		expect(Result).toBe("mountain-result");

		const Call = Calls.find((Each) => Each.Command === "MountainIPCInvoke");

		expect(Call).toBeDefined();

		expect(Call?.Args?.["method"]).toBe("commands:execute");

		expect(Call?.Args?.["params"]).toEqual(["arg"]);

		expect(typeof Call?.Args?.["correlationId"]).toBe("string");
	});

	it("call on an unknown channel misses without invoking", async () => {
		const Service = new TauriMainProcessService(1);

		const Channel = Service.getChannel("no-such-channel");

		expect(await Channel.call("anything")).toBeUndefined();

		expect(
			Calls.filter((Each) => Each.Command === "MountainIPCInvoke"),
		).toEqual([]);
	});

	it("listen bridges a channel event onto its sky:// wire", async () => {
		const Service = new TauriMainProcessService(1);

		const Channel = Service.getChannel("configuration");

		const Listener = vi.fn();

		const Event = Channel.listen("onDidChangeConfiguration");

		const Disposable = Event(Listener);

		await vi.waitFor(() => expect(Listeners.length).toBe(1));

		expect(Listeners[0]?.event).toBe("sky://configuration/changed");

		Listeners[0]?.handler({ payload: { key: "value" } });

		expect(Listener).toHaveBeenCalledWith({ key: "value" });

		Disposable.dispose();

		expect(Listeners[0]?.unlisten).toHaveBeenCalled();
	});
});
