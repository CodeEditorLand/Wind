/**
 * # Wind/Test/DisposableLeakTracker.test.ts: pins the dev-only disposable leak tracker
 *
 * @module DisposableLeakTracker Tests
 *
 * ## Contract
 *
 * - Proves tracking is enabled under the `__TRACK_DISPOSABLES__` define, `InstallDisposableLeakTracker` is idempotent, `TrackDisposable` returns its argument unchanged, an unregistered disposable warns once after the 3000 ms delay, and a registered one stays silent.
 *
 * ## Limits
 *
 * - Fake timers only: the real delay and real `console.warn` path are not exercised.
 * - `vitest.config.ts` defines `__TRACK_DISPOSABLES__` as `"true"`; production behaviour is not covered here.
 */

import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";

import {
	InstallDisposableLeakTracker,
	IsLeakTrackingEnabled,
	RegisterDisposable,
	TrackDisposable,
} from "../Source/Service/DisposableLeakTracker.js";

/** Logger handed to the tracker; cleared before each test. */
const Warn = vi.fn();

beforeAll(() => {
	InstallDisposableLeakTracker(Warn);
});

beforeEach(() => {
	Warn.mockClear();

	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

/** Suite proving the tracker's enable flag, idempotent install, transparent tracking and deferred warning. */
describe("DisposableLeakTracker", () => {
	/** Asserts tracking reports enabled when `__TRACK_DISPOSABLES__` is defined as `true`. */
	it("is enabled when the dev flag is defined", () => {
		expect(IsLeakTrackingEnabled()).toBe(true);
	});

	/** Asserts a repeat install returns `true` rather than reinstalling. */
	it("installs idempotently", () => {
		expect(InstallDisposableLeakTracker(Warn)).toBe(true);
	});

	/** Asserts `TrackDisposable` returns the same object reference it was given. */
	it("returns the tracked value unchanged", () => {
		const Value = { name: "Value" };

		expect(TrackDisposable(Value)).toBe(Value);
	});

	/** Asserts one warning naming `Leaky` after 3000 ms when the value was never registered. */
	it("warns about an unregistered disposable after the delay", () => {
		class Leaky {}

		TrackDisposable(new Leaky());

		vi.advanceTimersByTime(3000);

		expect(Warn).toHaveBeenCalledTimes(1);

		expect(Warn.mock.calls[0]?.[0]).toContain(
			"Potentially leaked disposable (Leaky)",
		);
	});

	/** Asserts no warning after 3000 ms once the value has been registered. */
	it("stays silent for a registered disposable", () => {
		const Value = {};

		TrackDisposable(Value);

		RegisterDisposable(Value);

		vi.advanceTimersByTime(3000);

		expect(Warn).not.toHaveBeenCalled();
	});
});
