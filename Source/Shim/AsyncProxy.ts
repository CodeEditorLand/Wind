/**
 * # Wind/Source/Shim/AsyncProxy.ts: wraps the eight global async primitives to batch zero-delay timeouts.
 *
 * @module Wind/Shim/AsyncProxy
 *
 * ## Contract
 *
 * - `installAsyncProxy()` returns immediately when `Gate.IsEnabled` is false; otherwise it replaces `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`, `requestAnimationFrame`, `cancelAnimationFrame`, `requestIdleCallback` and `cancelIdleCallback` on `globalThis`.
 * - A `setTimeout` with a missing or non-positive delay is queued and dispatched together in one batch scheduled with the captured original `setTimeout(flushBatch, 0)`.
 * - A `setTimeout` with a positive delay, every `setInterval`, and the animation-frame and idle-callback pairs delegate to the captured originals.
 * - String callbacks passed to `setTimeout` or `setInterval` are forwarded to the
 *   captured host timers where the host implements the legacy string form
 *   (browsers, the only install site of this shim), so the wrapper never
 *   evaluates them itself. Node hosts, whose native timers reject string
 *   handlers, keep the legacy string callback through an indirect `eval`
 *   fallback so Node-hosted callers and tests observe the same behavior.
 *
 * ## Limits
 *
 * - `requestAnimationFrame` and `requestIdleCallback` wrappers are pure passthrough; they add no scheduling or ordering.
 * - `setInterval` and non-zero `setTimeout` return the original handle, not the synthetic counter; only zero-delay timeouts and intervals return synthetic handles, and clearing a synthetic interval handle maps back through `ActiveIntervals`.
 * - Errors thrown by batched callbacks are swallowed.
 */

import { IsEnabled } from "./Gate.js";

// ──────────────────────────────────────
// Type helpers
// ──────────────────────────────────────

/** Signature of a timer callback */
type AnyCallback = (...args: any[]) => void;

// ──────────────────────────────────────
// Captured originals (before interception)
// ──────────────────────────────────────

/**
 * Real async primitives captured at module init.
 * Used as the underlying dispatch mechanism for non-zero-delay timers,
 * intervals and the animation-frame/idle pairs.
 */
const Originals = {

	cancelAnimationFrame: globalThis.cancelAnimationFrame?.bind(globalThis),

	cancelIdleCallback: (globalThis as Record<string, unknown>)[
		"cancelIdleCallback"
	]
		? (
				globalThis as typeof globalThis & {
					cancelIdleCallback: typeof globalThis.cancelIdleCallback;
				}
			).cancelIdleCallback.bind(globalThis)

		: undefined,

	clearInterval: globalThis.clearInterval.bind(globalThis),

	clearTimeout: globalThis.clearTimeout.bind(globalThis),

	requestAnimationFrame: globalThis.requestAnimationFrame?.bind(globalThis),

	requestIdleCallback: (globalThis as Record<string, unknown>)[
		"requestIdleCallback"
	]
		? (
				globalThis as typeof globalThis & {
					requestIdleCallback: typeof globalThis.requestIdleCallback;
				}
			).requestIdleCallback.bind(globalThis)

		: undefined,

	setInterval: globalThis.setInterval.bind(globalThis),

	setTimeout: globalThis.setTimeout.bind(globalThis),
};

/**
 * Whether the captured host timer accepts the legacy string-callback form.
 * Browsers compile the string natively; Node throws `TypeError` for a string
 * handler. The probe timer is cleared immediately and runs no code.
 */
const HostEvaluatesStringTimers: boolean = (() => {
	try {
		const Handle = Originals.setTimeout("", 0);

		Originals.clearTimeout(
			Handle as unknown as Parameters<typeof Originals.clearTimeout>[0],
		);

		return true;
	} catch {
		return false;
	}
})();

// ──────────────────────────────────────
// Scheduler batch state
// ──────────────────────────────────────

/** Pending timeouts waiting to be dispatched as a batch */
const PendingTimeouts: Array<{

	callback: AnyCallback;

	args: unknown[];

	handle: number;
}> = [];

/** Pending intervals (long-lived - tracked until cleared) */
const ActiveIntervals = new Map<number, ReturnType<typeof setInterval>>();

/** Whether a batch flush is already scheduled */
let BatchScheduled = false;

/** Next synthetic handle counter */
let NextHandle = 1;

// ──────────────────────────────────────
// Batch flush logic
// ──────────────────────────────────────

/** Dispatch every queued zero-delay timeout and clear the queue. */
function flushBatch(): void {

	BatchScheduled = false;

	// Snapshot and clear pending timeouts
	const batch = PendingTimeouts.splice(0, PendingTimeouts.length);

	// Dispatch all pending callbacks
	for (const entry of batch) {
		try {
			entry.callback(...entry.args);
		} catch {
			// Swallow errors - Land's error boundary handles them at a higher level
		}
	}
}

/** Schedule one `flushBatch` call on the next macrotask if none is pending. */
function scheduleBatch(): void {

	if (BatchScheduled) return;

	BatchScheduled = true;

	// Flush on the next macrotask with the captured original timer
	Originals.setTimeout(flushBatch, 0);
}

// ──────────────────────────────────────
// setTimeout interception
// ──────────────────────────────────────

/** Build the replacement `setTimeout` that batches zero-delay callbacks. */
function createProxySetTimeout(): typeof Originals.setTimeout {

	return function proxySetTimeout(
		callback: ((...args: any[]) => void) | string,

		delay?: number,
		...args: any[]
	): ReturnType<typeof setTimeout> {
		// Legacy string timers stay on the host timer where the host supports
		// them: the HTML timer initialization steps compile the string in
		// global scope, so the wrapper never evaluates code itself in browsers.
		if (typeof callback === "string" && HostEvaluatesStringTimers) {
			return Originals.setTimeout(
				callback,

				delay,
				...args,
			) as unknown as ReturnType<typeof setTimeout>;
		}

		const Callback: AnyCallback =
			typeof callback === "string"
				? () => {
						try {
							// Node host timers reject string handlers; keep the legacy
							// string callback working for Node-hosted callers.
							// eslint-disable-next-line no-eval
							(0, eval)(callback);
						} catch {
							// Swallow eval errors
						}
					}

				: callback;

		// If delay is 0 (or not specified), batch into next macrotask
		if (!delay || delay <= 0) {
			const handle = NextHandle++;

			PendingTimeouts.push({
				args,
				callback: Callback,
				handle,
			});

			scheduleBatch();

			// Synthetic handle - cast to environment-appropriate return type
			return handle as unknown as ReturnType<typeof setTimeout>;
		}

		// For non-zero delays, use the original setTimeout
		return Originals.setTimeout(
			Callback,

			delay,
			...args,
		) as unknown as ReturnType<typeof setTimeout>;
	} as typeof Originals.setTimeout;
}

// ──────────────────────────────────────
// setInterval interception
// ──────────────────────────────────────

/** Build the replacement `setInterval` that tracks synthetic handles. */
function createProxySetInterval(): typeof Originals.setInterval {

	return function proxySetInterval(
		callback: ((...args: any[]) => void) | string,

		delay?: number,
		...args: any[]
	): ReturnType<typeof setInterval> {
		const handle = NextHandle++;

		if (typeof callback === "string" && HostEvaluatesStringTimers) {
			ActiveIntervals.set(
				handle,

				Originals.setInterval(
					callback,

					delay,
					...args,
				) as unknown as ReturnType<typeof setInterval>,
			);

			// Synthetic handle
			return handle as unknown as ReturnType<typeof setInterval>;
		}

		if (typeof callback === "string") {
			const code = callback;

			const fn: AnyCallback = () => {
				try {
					(0, eval)(code);
				} catch {
					// Swallow eval errors
				}
			};

			ActiveIntervals.set(
				handle,

				Originals.setInterval(fn, delay, ...args),
			);

			// Synthetic handle
			return handle as unknown as ReturnType<typeof setInterval>;
		}

		ActiveIntervals.set(
			handle,

			Originals.setInterval(callback, delay, ...args),
		);

		// Synthetic handle
		return handle as unknown as ReturnType<typeof setInterval>;
	} as typeof Originals.setInterval;
}

// ──────────────────────────────────────
// clearTimeout / clearInterval interception
// ──────────────────────────────────────

/** Build the replacement `clearTimeout` that drops a queued synthetic handle or forwards to the original. */
function createProxyClearTimeout(): typeof Originals.clearTimeout {

	return function proxyClearTimeout(handle?: number): void {
		if (handle === undefined) return;

		// Try to remove from pending batch
		const idx = PendingTimeouts.findIndex((t) => t.handle === handle);

		if (idx !== -1) {
			PendingTimeouts.splice(idx, 1);

			return;
		}

		// Fall through to original
		Originals.clearTimeout(
			handle as Parameters<typeof Originals.clearTimeout>[0],
		);
	} as typeof Originals.clearTimeout;
}

/** Build the replacement `clearInterval` that maps synthetic handles back to real ones. */
function createProxyClearInterval(): typeof Originals.clearInterval {

	return function proxyClearInterval(handle?: number): void {
		if (handle === undefined) return;

		const realHandle = ActiveIntervals.get(handle);

		if (realHandle !== undefined) {
			Originals.clearInterval(
				realHandle as Parameters<typeof Originals.clearInterval>[0],
			);

			ActiveIntervals.delete(handle);

			return;
		}

		Originals.clearInterval(
			handle as Parameters<typeof Originals.clearInterval>[0],
		);
	} as typeof Originals.clearInterval;
}

// ──────────────────────────────────────
// requestAnimationFrame interception
// ──────────────────────────────────────

/** Build a passthrough `requestAnimationFrame` wrapper, returning `0` when the host lacks one. */
function createProxyRequestAnimationFrame(): typeof Originals.requestAnimationFrame {

	return function proxyRequestAnimationFrame(
		callback: FrameRequestCallback,
	): number {
		if (!Originals.requestAnimationFrame) return 0;

		return Originals.requestAnimationFrame(callback);
	} as typeof Originals.requestAnimationFrame;
}

/** Build a passthrough `cancelAnimationFrame` wrapper. */
function createProxyCancelAnimationFrame(): typeof Originals.cancelAnimationFrame {

	return function proxyCancelAnimationFrame(handle: number): void {
		if (Originals.cancelAnimationFrame) {
			Originals.cancelAnimationFrame(handle);
		}
	} as typeof Originals.cancelAnimationFrame;
}

// ──────────────────────────────────────
// requestIdleCallback interception
// ──────────────────────────────────────

/** Build a passthrough `requestIdleCallback` wrapper, returning `0` when the host lacks one. */
function createProxyRequestIdleCallback(): typeof Originals.requestIdleCallback {

	return function proxyRequestIdleCallback(
		callback: IdleRequestCallback,

		options?: IdleRequestOptions,
	): number {
		if (!Originals.requestIdleCallback) return 0;

		return Originals.requestIdleCallback(callback, options);
	} as typeof Originals.requestIdleCallback;
}

/** Build a passthrough `cancelIdleCallback` wrapper. */
function createProxyCancelIdleCallback(): typeof Originals.cancelIdleCallback {

	return function proxyCancelIdleCallback(handle: number): void {
		if (Originals.cancelIdleCallback) {
			Originals.cancelIdleCallback(handle);
		}
	} as typeof Originals.cancelIdleCallback;
}

// ──────────────────────────────────────
// Install / uninstall
// ──────────────────────────────────────

/**
 * Install async proxy interceptors by replacing all eight global async
 * primitives with the wrappers built here.
 *
 * Must be called once at startup before any application code runs.
 * Returns immediately when the shim is disabled.
 */
export default (): void => {

	if (!IsEnabled) return;

	// Replace globals with proxy wrappers
	globalThis.setTimeout =
		createProxySetTimeout() as typeof globalThis.setTimeout;

	globalThis.clearTimeout =
		createProxyClearTimeout() as typeof globalThis.clearTimeout;

	globalThis.setInterval =
		createProxySetInterval() as typeof globalThis.setInterval;

	globalThis.clearInterval =
		createProxyClearInterval() as typeof globalThis.clearInterval;

	globalThis.requestAnimationFrame =
		createProxyRequestAnimationFrame() as typeof globalThis.requestAnimationFrame;

	globalThis.cancelAnimationFrame =
		createProxyCancelAnimationFrame() as typeof globalThis.cancelAnimationFrame;

	globalThis.requestIdleCallback =
		createProxyRequestIdleCallback() as typeof globalThis.requestIdleCallback;

	globalThis.cancelIdleCallback =
		createProxyCancelIdleCallback() as typeof globalThis.cancelIdleCallback;
};
