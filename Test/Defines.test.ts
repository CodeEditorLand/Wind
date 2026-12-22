/**
 * # Wind/Test/Defines.test.ts: build-define pass-through for the Rust provider map
 *
 * @module Test/Defines
 *
 * ## Contract
 *
 * - `ResolveDefines` returns the JSON map from `__LAND_DEFINES__` verbatim:
 *   the Rust provider owns every derivation, so the TypeScript mirror decides
 *   no value.
 * - Without `__LAND_DEFINES__`, the mirror returns an empty map.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Exercises the resolver only; it does not run a bundler or a service worker.
 */

import { describe, expect, it } from "vitest";

import { ResolveDefines } from "../Source/Configuration/Defines.js";

describe("ResolveDefines provider map", () => {
	it("returns the __LAND_DEFINES__ map verbatim", () => {
		const Map = {
			__DEV__: "true",

			__INCREMENT__: '"DEVELOPMENT-digest-1"',

			"import.meta.env.Render": '"true"',
		};

		expect(
			ResolveDefines({ __LAND_DEFINES__: JSON.stringify(Map) }),
		).toEqual(Map);
	});

	it("returns an empty map when the provider did not supply one", () => {
		expect(ResolveDefines({ NODE_ENV: "development" })).toEqual({});
	});
});
