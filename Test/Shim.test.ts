/**
 * # Wind/Test/Shim.test.ts: shim gate and redirect bus surface gate.
 *
 * @module Test/Shim
 *
 * ## Contract
 *
 * - `Gate defaults to None`: `IsEnabled`, `IsProxy`, `IsReplace`, `IsOwn` and
 *   `IsPreempt` are false and `CurrentLevel` is `"None"` under the vitest
 *   `__LandTier_Shim__ = "None"` define.
 * - `createInterceptedInvoke returns the original invoke when disabled`: the
 *   wrapped function is identical to the input.
 * - `Intercept decision branches with the shim enabled` (mocked `Gate.IsEnabled
 *   = true`): `PASSTHROUGH` forwards `method`/`params` to the original invoke;
 *   `DISCARD` returns `null` without invoking; `SWALLOW` returns the
 *   `RedirectBus` handler result and never invokes the original; `MIXED`
 *   returns the handler result and fires the original without awaiting it; a
 *   parameter-aware rule condition receives the real `params` from both
 *   `SwallowMap.decide` and `Intercept`.
 * - `RedirectBus registers, replaces, routes and unregisters handlers`: first
 *   matching handler wins; no handler resolves `undefined`; `unregister`
 *   removes the handler.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Shim level is `None` for the real Gate; the decision branches run against a
 *   mocked `Gate.IsEnabled = true` module. The DOM/network/async interceptors
 *   are not exercised here.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
	CurrentLevel,
	IsEnabled,
	IsOwn,
	IsPreempt,
	IsProxy,
	IsReplace,
} from "../Source/Shim/Gate.js";

import { createInterceptedInvoke } from "../Source/Shim/IPCInterceptor.js";

import RedirectBus from "../Source/Shim/RedirectBus.js";

afterEach(() => {
	RedirectBus.unregister("statusbar:");

	RedirectBus.unregister("discard:");

	RedirectBus.unregister("param:");

	vi.restoreAllMocks();
});

describe("Wind shim", () => {
	it("Gate defaults to None", () => {
		expect(CurrentLevel).toBe("None");

		expect(IsEnabled).toBe(false);

		expect(IsProxy).toBe(false);

		expect(IsReplace).toBe(false);

		expect(IsOwn).toBe(false);

		expect(IsPreempt).toBe(false);
	});

	it("createInterceptedInvoke returns the original invoke when disabled", () => {
		const Original = vi.fn(async () => "value");

		expect(createInterceptedInvoke(Original as any)).toBe(Original);
	});

	it("Intercept decision branches with the shim enabled", async () => {
		const {
			Intercept,
			RedirectBus: Bus,
			SwallowMap,
		} = await (async (): Promise<{
			Intercept: (
				Method: string,

				Params: unknown[],

				Original: (
					Method: string,

					Params: unknown[],
				) => Promise<unknown>,
			) => Promise<unknown>;

			SwallowMap: typeof import("../Source/Shim/SwallowMap.js").default;

			RedirectBus: typeof import("../Source/Shim/RedirectBus.js").default;
		}> => {
			vi.resetModules();

			vi.doMock("../Source/Shim/Gate.js", () => ({ IsEnabled: true }));

			const { Intercept } =
				await import("../Source/Shim/IPCInterceptor.js");

			const SwallowMap = (await import("../Source/Shim/SwallowMap.js"))
				.default;

			const RedirectBus = (await import("../Source/Shim/RedirectBus.js"))
				.default;

			return { Intercept, RedirectBus, SwallowMap };
		})();

		SwallowMap.load([]);

		const Original = vi.fn(async () => "original");

		await expect(
			Intercept("unknown:method", [1], Original as any),
		).resolves.toBe("original");

		expect(Original).toHaveBeenCalledWith("unknown:method", [1]);

		SwallowMap.load([
			{ action: "DISCARD", pattern: "discard:", redirectTo: "None" },
		]);

		await expect(
			Intercept("discard:thing", [1], Original as any),
		).resolves.toBeNull();

		SwallowMap.load([
			{ action: "SWALLOW", pattern: "statusbar:", redirectTo: "Wind" },
		]);

		Bus.register({
			handle: async () => "land-result",

			pattern: "statusbar:",
		});

		await expect(
			Intercept("statusbar:set", ["x"], Original as any),
		).resolves.toBe("land-result");

		SwallowMap.load([
			{ action: "MIXED", pattern: "statusbar:", redirectTo: "Wind" },
		]);

		await expect(
			Intercept("statusbar:set", ["x"], Original as any),
		).resolves.toBe("land-result");

		SwallowMap.load([
			{
				action: "SWALLOW",
				condition: (_method, params) => params[0] === "yes",
				pattern: "param:",
				redirectTo: "Wind",
			},
		]);

		Bus.register({
			handle: async () => "param-result",

			pattern: "param:",
		});

		expect(SwallowMap.decide("param:thing", ["no"]).action).toBe(
			"PASSTHROUGH",
		);

		expect(SwallowMap.decide("param:thing", ["yes"]).action).toBe(
			"SWALLOW",
		);

		await expect(
			Intercept("param:thing", ["no"], Original as any),
		).resolves.toBe("original");

		await expect(
			Intercept("param:thing", ["yes"], Original as any),
		).resolves.toBe("param-result");

		expect(Original).toHaveBeenCalledTimes(3);
	});

	it("RedirectBus registers, replaces, routes and unregisters handlers", async () => {
		RedirectBus.register({
			handle: async () => "first",

			pattern: "statusbar:",
		});

		RedirectBus.register({
			handle: async () => "second",

			pattern: "statusbar:",
		});

		await expect(RedirectBus.route("statusbar:set", [])).resolves.toBe(
			"second",
		);

		await expect(
			RedirectBus.route("unmatched", []),
		).resolves.toBeUndefined();

		RedirectBus.unregister("statusbar:");

		await expect(
			RedirectBus.route("statusbar:set", []),
		).resolves.toBeUndefined();
	});
});
