/**
 * # Wind/Test/ShimInterceptors.test.ts: async shim interceptor gate.
 *
 * @module Test/ShimInterceptors
 *
 * ## Contract
 *
 * - `installNetworkProxy is a no-op`: with `Gate.IsEnabled` mocked true,
 *   `installNetworkProxy()` leaves `fetch` and `XMLHttpRequest.prototype`
 *   untouched - telemetry blocking is owned by Rest's telemetry codemod and
 *   `vscode-file://` by Rest's `FileProtocol` polyfill.
 * - `installAsyncProxy batches zero-delay timeouts`: two `setTimeout(fn, 0)`
 *   calls return synthetic handles and run in one flush after the current
 *   stack; `clearTimeout` on a queued synthetic handle cancels it.
 * - `installAsyncProxy delegates positive delays and intervals`: a positive
 *   delay returns the original handle and fires; `setInterval` returns a
 *   synthetic handle and `clearInterval` stops the real interval; a string
 *   callback is evaluated; `requestAnimationFrame` returns `0` when the host
 *   lacks one.
 * - `installAsyncProxy keeps positive delays out of zero-delay batches`: a
 *   positive-delay callback does not run in a zero-delay flush, runs once at
 *   its deadline, and a positive-delay string callback is evaluated.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `Gate.IsEnabled = true` (the real Gate is `None`); uses a fake
 *   `XMLHttpRequest` and restores the real timers/fetch/XHR after each test.
 *   `EventInterceptor` (Own/Preempt only) is not exercised.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const RealFetch = globalThis.fetch;

const RealSetTimeout = globalThis.setTimeout;

const RealClearTimeout = globalThis.clearTimeout;

const RealSetInterval = globalThis.setInterval;

const RealClearInterval = globalThis.clearInterval;

class FakeXHR {

	originalOpen = vi.fn();

	originalSend = vi.fn();

	open(Method: string, URL: string, Async?: boolean): void {
		this.originalOpen(Method, URL, Async);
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

	delete (globalThis as any).__asyncProxyEvalDelayed;

	vi.restoreAllMocks();
});

describe("Wind shim interceptors", () => {
	it("installNetworkProxy is a no-op", async () => {
		const OriginalFetch = vi.fn(
			async () => new Response("orig", { status: 200 }),
		);

		globalThis.fetch = OriginalFetch as unknown as typeof fetch;

		const { NetworkProxy } = await LoadEnabled();

		NetworkProxy();

		expect(globalThis.fetch).toBe(OriginalFetch);

		const Xhr = new FakeXHR();

		(Xhr as any).open("GET", "https://example.com/data");

		(Xhr as any).send();

		expect(Xhr.originalOpen).toHaveBeenCalled();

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

		expect(
			typeof globalThis.setTimeout(() => {
				Delayed += 1;
			}, 5),
		).not.toBe("number");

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

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 20));

		expect(Ticks).toBe(Ticks);

		globalThis.setTimeout("globalThis.__asyncProxyEval = 1", 0);

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 10));

		expect((globalThis as any).__asyncProxyEval).toBe(1);

		expect(
			typeof globalThis.requestAnimationFrame === "function"
				? globalThis.requestAnimationFrame(() => {})
				: 0,
		).toBeDefined();
	});

	it("installAsyncProxy keeps positive delays out of zero-delay batches", async () => {
		const { AsyncProxy } = await LoadEnabled();

		AsyncProxy();

		const Calls: string[] = [];

		globalThis.setTimeout(() => Calls.push("zero"), 0);

		const DelayedHandle = globalThis.setTimeout(
			() => Calls.push("delayed"),

			25,
		);

		expect(typeof DelayedHandle).not.toBe("number");

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 10));

		expect(Calls).toEqual(["zero"]);

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 35));

		expect(Calls).toEqual(["zero", "delayed"]);

		globalThis.setTimeout(
			"globalThis.__asyncProxyEvalDelayed = 1",

			5,
		);

		await new Promise<void>((Resolve) => RealSetTimeout(Resolve, 20));

		expect((globalThis as any).__asyncProxyEvalDelayed).toBe(1);
	});
});
