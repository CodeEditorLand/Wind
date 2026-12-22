/**
 * # Wind/Test/Defines.test.ts: build-define pass-through for the Rust provider values
 *
 * @module Test/Defines
 *
 * ## Contract
 *
 * - `ResolveDefines` passes the `__INCREMENT__` environment value verbatim:
 *   the Rust provider (`Common::Build::Increment`) owns the prefix and
 *   fallback, so the TypeScript mirror decides no shape.
 * - Without a supplied `__INCREMENT__`, the mirror falls back to `Unversioned`.
 * - `ResolveDefines` passes `__DEV__` and `__TRACK_DISPOSABLES__` through as
 *   booleans from `Common::Build::Dev`; without them both fall back to false.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Exercises the resolver only; it does not run a bundler or a service worker.
 */

import { describe, expect, it } from "vitest";

import { ResolveDefines } from "../Source/Configuration/Defines.js";

const Increment = (Env: Record<string, string | undefined>): string =>
	JSON.parse(ResolveDefines(Env)["__INCREMENT__"]!) as string;

const Dev = (
	Env: Record<string, string | undefined>,
	Name: "__DEV__" | "__TRACK_DISPOSABLES__",
): boolean => JSON.parse(ResolveDefines(Env)[Name]!) as boolean;

describe("ResolveDefines increment", () => {
	it("passes the supplied __INCREMENT__ through verbatim", () => {
		expect(
			Increment({
				NODE_ENV: "development",

				__INCREMENT__: "DEVELOPMENT-digest-1",
			}),
		).toBe("DEVELOPMENT-digest-1");

		expect(
			Increment({
				NODE_ENV: "production",

				__INCREMENT__: "PRODUCTION-digest-2",
			}),
		).toBe("PRODUCTION-digest-2");
	});

	it("falls back to Unversioned when the Rust provider did not supply one", () => {
		expect(Increment({ NODE_ENV: "development" })).toBe("Unversioned");
	});
});

describe("ResolveDefines dev flags", () => {
	it("passes the supplied __DEV__ and __TRACK_DISPOSABLES__ through", () => {
		const Env = {
			NODE_ENV: "production",

			__DEV__: "true",

			__TRACK_DISPOSABLES__: "false",
		};

		expect(Dev(Env, "__DEV__")).toBe(true);

		expect(Dev(Env, "__TRACK_DISPOSABLES__")).toBe(false);
	});

	it("falls back to false when the Rust provider did not supply them", () => {
		const Env = { NODE_ENV: "development" };

		expect(Dev(Env, "__DEV__")).toBe(false);

		expect(Dev(Env, "__TRACK_DISPOSABLES__")).toBe(false);
	});
});
