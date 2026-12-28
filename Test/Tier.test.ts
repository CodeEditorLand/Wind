/**
 * # Wind/Test/Tier.test.ts: tier routing surface gate.
 *
 * @module Test/Tier
 *
 * ## Contract
 *
 * - `TierIPC=Node routes routed channels to cocoon:request`: `commands/execute`
 *   invokes `MountainIPCInvoke` with `method: "cocoon:request"` and
 *   `params: ["commands:execute", "arg"]` (the correlation id rides beside
 *   them), never `method: "commands:execute"`.
 * - `TierIPC=NodeDeferred falls back to cocoon:request on undefined`:
 *   Mountain answers `undefined` for `commands:execute`, then `cocoon:request`
 *   is invoked for the same method and its result returned.
 * - `TierIPC=NodeDeferred keeps a null Mountain result`: `null` is a legitimate
 *   Mountain answer and does not fall through to Cocoon.
 * - `TierIPC=NodeDeferred keeps cancellation on the undefined fallback`: a
 *   token cancelled while Mountain is answering `undefined` rejects the
 *   `cocoon:request` fallback with `CancelledError` and sends nothing.
 * - `TierIPC=NodeDeferred keeps cancellation on the error fallback`: an
 *   already-cancelled token rejects the `cocoon:request` error fallback with
 *   `CancelledError` without invoking the host.
 * - `TierTerminal=Node routes the localPty prefix to cocoon:request` while
 *   `TierIPC` stays `Mountain`.
 * - `TierWebSocket defaults to Disabled`: `TierIPC=WebSocket` with no
 *   `TierWebSocket` override does not use Mist and falls through to
 *   `MountainIPCInvoke` with the routed method.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Sets `globalThis.__LandTiers` and resets the module registry per test; no
 *   real Tauri host, Mountain or Cocoon process is exercised. The enabled
 *   WebSocket tier (`TierWebSocket` not `Disabled` plus a live Mist socket) is
 *   not covered here.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const Invoke = vi.fn();

async function LoadService(Tiers: Record<string, string>): Promise<{

	TauriMainProcessService: typeof import("../Source/Service/TauriMainProcessService.js").TauriMainProcessService;
}> {

	(globalThis as any).__LandTiers = Tiers;

	vi.resetModules();

	const { TauriMainProcessService } =
		await import("../Source/Service/TauriMainProcessService.js");

	return { TauriMainProcessService };
}

beforeEach(() => {
	Invoke.mockReset();

	((): void => {
		(globalThis as any).window = {
			__TAURI__: { core: { invoke: Invoke } },
		};
	})();
});

afterEach(() => {
	delete (globalThis as any).__LandTiers;

	vi.restoreAllMocks();
});

describe("Wind tier routing", () => {
	it("TierIPC=Node routes routed channels to cocoon:request", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "cocoon:request") return "node-result";

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			TierIPC: "Node",
		});

		expect(
			await new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"]),
		).toBe("node-result");

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			correlationID: expect.any(String),

			method: "cocoon:request",

			params: ["commands:execute", "arg"],
		});

		expect(
			Invoke.mock.calls.some(
				([, Args]: any[]) => Args?.["method"] === "commands:execute",
			),
		).toBe(false);
	});

	it("TierIPC=NodeDeferred falls back to cocoon:request on undefined", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "cocoon:request") return "deferred-result";

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			TierIPC: "NodeDeferred",
		});

		expect(
			await new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"]),
		).toBe("deferred-result");

		expect(
			Invoke.mock.calls.map(([, Args]: any[]) => Args?.["method"]),
		).toEqual(["commands:execute", "cocoon:request"]);

		expect(Invoke.mock.calls[1]?.[1]).toEqual({
			correlationID: expect.any(String),

			method: "cocoon:request",

			params: ["commands:execute", "arg"],
		});
	});

	it("TierIPC=NodeDeferred keeps a null Mountain result", async () => {
		Invoke.mockImplementation(async () => null);

		const { TauriMainProcessService } = await LoadService({
			TierIPC: "NodeDeferred",
		});

		expect(
			await new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"]),
		).toBeNull();

		expect(Invoke.mock.calls.length).toBe(1);

		expect(Invoke.mock.calls[0]?.[1]?.["method"]).toBe("commands:execute");
	});

	it("TierIPC=NodeDeferred keeps cancellation on the undefined fallback", async () => {
		let Cancelled = false;

		const Listeners = new Set<() => void>();

		const Token = {
			get isCancellationRequested(): boolean {
				return Cancelled;
			},

			onCancellationRequested: (Listener: () => void) => {
				Listeners.add(Listener);

				return {
					dispose: () => {
						Listeners.delete(Listener);
					},
				};
			},
		};

		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "commands:execute") {
				Cancelled = true;

				for (const Listener of [...Listeners]) Listener();

				return undefined;
			}

			if (Args?.["method"] === "cocoon:request") return "deferred-result";

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			TierIPC: "NodeDeferred",
		});

		await expect(
			new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"], Token),
		).rejects.toMatchObject({
			Reason: "cancelled",
			name: "CancelledError",
		});

		expect(
			Invoke.mock.calls.some(
				([, Args]: any[]) => Args?.["method"] === "cocoon:request",
			),
		).toBe(false);
	});

	it("TierIPC=NodeDeferred keeps cancellation on the error fallback", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "cocoon:request") return "deferred-result";

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			TierIPC: "NodeDeferred",
		});

		const Token = { isCancellationRequested: true };

		await expect(
			new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"], Token),
		).rejects.toMatchObject({
			Reason: "cancelled",
			name: "CancelledError",
		});

		expect(Invoke).not.toHaveBeenCalled();
	});

	it("TierTerminal=Node routes the localPty prefix to cocoon:request", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "cocoon:request") return "pty-result";

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			TierIPC: "Mountain",

			TierTerminal: "Node",
		});

		expect(
			await new TauriMainProcessService(1)
				.getChannel("localPty")
				.call("start", ["x"]),
		).toBe("pty-result");

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			correlationID: expect.any(String),

			method: "cocoon:request",

			params: ["localPty:start", "x"],
		});
	});

	it("TierWebSocket defaults to Disabled", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "commands:execute")

				return "mountain-result";

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			TierIPC: "WebSocket",
		});

		expect(
			await new TauriMainProcessService(1)
				.getChannel("commands")
				.call("execute", ["arg"]),
		).toBe("mountain-result");

		expect(Invoke.mock.calls[0]?.[1]?.["method"]).toBe("commands:execute");

		expect(Invoke.mock.calls.length).toBe(1);
	});
});
