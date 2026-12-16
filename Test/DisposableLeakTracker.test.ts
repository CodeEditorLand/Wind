/**
 * @module DisposableLeakTracker Tests
 * @description
 * Pins the dev-only disposable leak tracker: enabled under the build define,
 * idempotent install, transparent tracking, a warning for an unregistered
 * disposable after the delay, and silence for a registered one.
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

describe("DisposableLeakTracker", () => {
	it("is enabled when the dev flag is defined", () => {
		expect(IsLeakTrackingEnabled()).toBe(true);
	});

	it("installs idempotently", () => {
		expect(InstallDisposableLeakTracker(Warn)).toBe(true);
	});

	it("returns the tracked value unchanged", () => {
		const Value = { name: "Value" };

		expect(TrackDisposable(Value)).toBe(Value);
	});

	it("warns about an unregistered disposable after the delay", () => {
		class Leaky {}

		TrackDisposable(new Leaky());

		vi.advanceTimersByTime(3000);

		expect(Warn).toHaveBeenCalledTimes(1);

		expect(Warn.mock.calls[0]?.[0]).toContain(
			"Potentially leaked disposable (Leaky)",
		);
	});

	it("stays silent for a registered disposable", () => {
		const Value = {};

		TrackDisposable(Value);

		RegisterDisposable(Value);

		vi.advanceTimersByTime(3000);

		expect(Warn).not.toHaveBeenCalled();
	});
});
