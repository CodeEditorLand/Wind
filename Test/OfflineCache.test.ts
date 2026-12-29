/**
 * # Wind/Test/OfflineCache.test.ts: offline/PWA service-worker cache gate.
 *
 * @module Test/OfflineCache
 *
 * ## Contract
 *
 * - `BuildIncrement uses the __INCREMENT__ define`: returns `"test"` under the
 *   vitest define (and the build id in a built bundle), never an empty string.
 * - `CacheName is named by the increment`: `land-workbench-<increment>`
 *   (characters outside `A-Za-z0-9._-` replaced with `-`), deterministic and
 *   identical for the same route.
 * - `IsOffline is the RendererPlan Offline flag`: true for R40 and the
 *   `Offline` preset; false for R30 (embedded), R1 (server) and the default
 *   route.
 * - `RegisterServiceWorker registers only on an offline route with a service
 *   worker`: calls `navigator.serviceWorker.register("/sw.js", { scope: "/" })`
 *   and returns the registration; returns `null` without calling register on a
 *   non-offline route or when `navigator.serviceWorker` is absent.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Uses the vitest `__INCREMENT__` define and a fake `navigator.serviceWorker`;
 *   no real service worker or cache is exercised.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { ResolveRoute, WindRoute } from "../Source/Configuration/Route.js";

import {
	BuildIncrement,
	CacheName,
	IsOffline,
	RegisterServiceWorker,
} from "../Source/Service/OfflineCache.js";

const OriginalNavigator = (globalThis as any).navigator;

afterEach(() => {
	if (OriginalNavigator === undefined) {
		delete (globalThis as any).navigator;
	} else {
		Object.defineProperty(globalThis, "navigator", {
			configurable: true,

			value: OriginalNavigator,

			writable: true,
		});
	}

	vi.restoreAllMocks();
});

describe("Wind offline/PWA cache", () => {
	it("BuildIncrement uses the __INCREMENT__ define", () => {
		expect(BuildIncrement()).toBe("test");
	});

	it("CacheName is named by the increment", () => {
		const Name = CacheName();

		expect(Name).toBe("land-workbench-test");

		expect(Name).toMatch(/^land-workbench-[A-Za-z0-9._-]+$/);

		expect(CacheName(ResolveRoute({ LandRoute: "R40" }))).toBe(Name);
	});

	it("IsOffline is the RendererPlan Offline flag", () => {
		expect(IsOffline(ResolveRoute({ LandRoute: "R40" }))).toBe(true);

		expect(IsOffline(ResolveRoute({ LandRoute: "Offline" }))).toBe(true);

		expect(IsOffline(ResolveRoute({ LandRoute: "R30" }))).toBe(false);

		expect(IsOffline(ResolveRoute({ LandRoute: "R1" }))).toBe(false);

		expect(IsOffline(WindRoute)).toBe(false);
	});

	it("RegisterServiceWorker registers only on an offline route with a service worker", async () => {
		const Registration = { scope: "/" };

		const Register = vi.fn(async () => Registration);

		Object.defineProperty(globalThis, "navigator", {
			configurable: true,

			value: { serviceWorker: { register: Register } },

			writable: true,
		});

		const OfflineRoute = ResolveRoute({ LandRoute: "R40" });

		await expect(RegisterServiceWorker(OfflineRoute)).resolves.toBe(
			Registration,
		);

		expect(Register).toHaveBeenCalledWith("/sw.js", { scope: "/" });

		Register.mockClear();

		await expect(
			RegisterServiceWorker(ResolveRoute({ LandRoute: "R30" })),
		).resolves.toBeNull();

		expect(Register).not.toHaveBeenCalled();

		Object.defineProperty(globalThis, "navigator", {
			configurable: true,

			value: {},

			writable: true,
		});

		await expect(RegisterServiceWorker(OfflineRoute)).resolves.toBeNull();
	});
});
