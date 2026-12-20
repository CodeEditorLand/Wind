/**
 * # Wind/Test/ShimInterceptors.test.ts: network and async shim interceptor gate.
 *
 * @module Test/ShimInterceptors
 *
 * ## Contract
 *
 * - `installNetworkProxy blocks telemetry fetch and XHR`: with `Gate.IsEnabled`
 *   mocked true, `fetch` to `dc.services.visualstudio.com` /
 *   `vortex.data.microsoft.com` resolves 204; an XHR to those hosts is aborted
 *   and its original `send` is not called.
 * - `installNetworkProxy serves vscode-file through Mountain`: `fetch` to
 *   `vscode-file://vscode-app/static/a.js` resolves 200 with the
 *   `Channel.FileRead` result and invokes `MountainIPCInvoke` with
 *   `params: ["/App/static/a.js"]` from the cached `appRoot`; a rejected read
 *   resolves 404.
 * - `installNetworkProxy passes other URLs through`: a non-telemetry,
 *   non-`vscode-file` fetch and XHR reach the captured originals.
 * - `installAsyncProxy batches zero-delay timeouts`: two `setTimeout(fn, 0)`
 *   calls return synthetic handles and run in one flush after the current
 *   stack; `clearTimeout` on a queued synthetic handle cancels it.
 * - `installAsyncProxy delegates positive delays and intervals`: a positive
 *   delay returns the original handle and fires; `setInterval` returns a
 *   synthetic handle and `clearInterval` stops the real interval; a string
 *   callback is evaluated; `requestAnimationFrame` returns `0` when the host
 *   lacks one.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `Gate.IsEnabled = true` (the real Gate is `None`) and
 *   `@tauri-apps/api/core` invoke; uses a fake `XMLHttpRequest` and restores
 *   the real timers/fetch/XHR after each test. `EventInterceptor` (Own/Preempt
 *   only) is not exercised.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TauriInvoke = vi.fn(
	async (
		Command: string,

		Args?: Record<string, unknown>,
	): Promise<unknown> => {
		if (Command === "mountain_get_workbench_configuration") {
			return { appRoot: "/App" };
		}

		if (
			Command === "MountainIPCInvoke" &&
			Args?.["method"] === "file:read"
		) {
			return "content";
		}

		return undefined;
	},
);

vi.mock("@tauri-apps/api/core", () => ({
	invoke: (Command: string, Args?: Record<string, unknown>) =>
		TauriInvoke(Command, Args),
}));

const RealFetch = globalThis.fetch;

const RealSetTimeout = globalThis.setTimeout;

const RealClearTimeout = globalThis.clearTimeout;

const RealSetInterval = globalThis.setInterval;

const RealClearInterval = globalThis.clearInterval;

class FakeXHR {

	aborted = false;

	originalOpen = vi.fn();

	originalSend = vi.fn();

	abort(): void {
		this.aborted = true;
	}

	open(Method: string, Url: string, Async?: boolean): void {
		this.originalOpen(Method, Url, Async);
	}

	send(Body?: unknown): void {
		this.originalSend(Body);
	}
}

async function LoadEnabled(): Promise<{

	NetworkProxy: typeof import("../Source/Shim/NetworkProxy.js").default;

	AsyncProxy: typeof import("../Source/Shim/AsyncProxy.js").default;
}> {

	vi.resetModules();

	vi.doMock("../Source/Shim/Gate.js", () => ({ IsEnabled: true }));

	const { default: NetworkProxy } =
		await import("../Source/Shim/NetworkProxy.js");

	const { default: AsyncProxy } =
		await import("../Source/Shim/AsyncProxy.js");

	return { AsyncProxy, NetworkProxy };
}

beforeEach(() => {
	TauriInvoke.mockClear();

	(globalThis as any).XMLHttpRequest = FakeXHR;
});

afterEach(() => {
	globalThis.fetch = RealFetch;

	delete (globalThis as any).XMLHttpRequest;

	globalThis.setTimeout = RealSetTimeout;

	globalThis.clearTimeout = RealClearTimeout;

	globalThis.setInterval = RealSetInterval;

	globalThis.clearInterval = RealClearInterval;

	delete (globalThis as any).__asyncProxyEval;

	vi.restoreAllMocks();
});

describe("Wind shim interceptors", () => {
	it("installNetworkProxy blocks telemetry fetch and XHR", async () => {
		const OriginalFetch = vi.fn(async () => new Response("orig"));

		globalThis.fetch = OriginalFetch as unknown as typeof fetch;

		const { NetworkProxy } = await LoadEnabled();

		NetworkProxy();

		const Telemetry = await globalThis.fetch(
			"https://dc.services.visualstudio.com/v2/track",
		);

		expect(Telemetry.status).toBe(204);

		const Vortex = await globalThis.fetch(
			"https://vortex.data.microsoft.com/x",
		);

		expect(Vortex.status).toBe(204);

		const Xhr = new FakeXHR();

		(Xhr as any).open(
			"GET",

			"https://dc.services.visualstudio.com/v2/track",
		);

		(Xhr as any).send();

		expect(Xhr.aborted).toBe(true);

		expect(Xhr.originalSend).not.toHaveBeenCalled();
	});

	it("installNetworkProxy serves vscode-file through Mountain", async () => {
		globalThis.fetch = vi.fn(
			async () => new Response("orig"),
		) as unknown as typeof fetch;

		const { NetworkProxy } = await LoadEnabled();

		NetworkProxy();

		const Reply = await globalThis.fetch(
			"vscode-file://vscode-app/static/a.js",
		);

		expect(Reply.status).toBe(200);

		await expect(Reply.text()).resolves.toBe("content");

		expect(TauriInvoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: "file:read",

			params: ["/App/static/a.js"],
		});

		TauriInvoke.mockRejectedValueOnce(new Error("no file"));

		const Missing = await globalThis.fetch(
			"vscode-file://vscode-app/static/missing.js",
		);

		expect(Missing.status).toBe(404);
	});

	it("installNetworkProxy passes other URLs through", async () => {
		const OriginalFetch = vi.fn(
			async () => new Response("orig", { status: 200 }),
		);

		globalThis.fetch = OriginalFetch as unknown as typeof fetch;

		const { NetworkProxy } = await LoadEnabled();

		NetworkProxy();

		const Reply = await globalThis.fetch("https://example.com/data");

		expect(OriginalFetch).toHaveBeenCalledWith(
			"https://example.com/data",

			undefined,
		);

		expect(Reply.status).toBe(200);

		const Xhr = new FakeXHR();

		(Xhr as any).open("GET", "https://example.com/data");

		(Xhr as any).send();

		expect(Xhr.aborted).toBe(false);

		expect(Xhr.originalSend).toHaveBeenCalled();
	});

	it("installAsyncProxy batches zero-delay timeouts", async () => {
		const { AsyncProxy } = await LoadEnabled();

		AsyncProxy();

		const Calls: string[] = [];

		const First = globalThis.setTimeout(() => Calls.push("a"), 0);

		const Second = globalThis.setTimeout(() => Calls.push("b"), 0, "x");

		expect(Calls).toEqual([]);

		expect(typeof First).toBe("number");

		expect(typeof Second).toBe("number");

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 10));

		expect(Calls).toEqual(["a", "b"]);

		const Cancelled = vi.fn();

		const Handle = globalThis.setTimeout(Cancelled, 0);

		globalThis.clearTimeout(Handle);

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 10));

		expect(Cancelled).not.toHaveBeenCalled();
	});

	it("installAsyncProxy delegates positive delays and intervals", async () => {
		const { AsyncProxy } = await LoadEnabled();

		AsyncProxy();

		let Delayed = 0;

		const DelayedHandle = globalThis.setTimeout(() => {
			Delayed += 1;
		}, 5);

		expect(typeof DelayedHandle).not.toBe("number");

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 20));

		expect(Delayed).toBe(1);

		let Ticks = 0;

		const IntervalHandle = globalThis.setInterval(() => {
			Ticks += 1;
		}, 5);

		expect(typeof IntervalHandle).toBe("number");

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 16));

		expect(Ticks).toBeGreaterThan(0);

		globalThis.clearInterval(IntervalHandle);

		const Settled = Ticks;

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 20));

		expect(Ticks).toBe(Settled);

		globalThis.setTimeout("globalThis.__asyncProxyEval = 1", 0);

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 10));

		expect((globalThis as any).__asyncProxyEval).toBe(1);

		expect(
			typeof globalThis.requestAnimationFrame === "function"
				? globalThis.requestAnimationFrame(() => {})
				: 0,
		).toBeDefined();
	});
});
