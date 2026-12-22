/**
 * # Wind/Test/Defines.test.ts: build-define resolution for the service worker increment
 *
 * @module Test/Defines
 *
 * ## Contract
 *
 * - `ResolveDefines` uses a caller-supplied `Increment` verbatim for the
 *   `__INCREMENT__` define, prefixed by `PRODUCTION-` or `DEVELOPMENT-`.
 * - Without a supplied `Increment`, a development build gets a fresh
 *   non-`Unversioned` id (never the old constant cache name), while a
 *   production build keeps the deterministic `PRODUCTION-Unversioned` fallback.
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

describe("ResolveDefines increment", () => {
	it("uses a supplied Increment with the environment prefix", () => {
		expect(
			Increment({ NODE_ENV: "development", Increment: "digest-1" }),
		).toBe("DEVELOPMENT-digest-1");

		expect(
			Increment({ NODE_ENV: "production", Increment: "digest-2" }),
		).toBe("PRODUCTION-digest-2");
	});

	it("gives a development build a fresh non-Unversioned increment", () => {
		const Value = Increment({ NODE_ENV: "development" });

		expect(Value).toMatch(/^DEVELOPMENT-[a-z0-9]+$/);

		expect(Value).not.toBe("DEVELOPMENT-Unversioned");
	});

	it("keeps production deterministic when no Increment is supplied", () => {
		expect(Increment({ NODE_ENV: "production" })).toBe(
			"PRODUCTION-Unversioned",
		);
	});
});
