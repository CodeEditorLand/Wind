/**
 * # Wind/Test/Defines.test.ts: build-define pass-through and table-derived fallback
 *
 * @module Test/Defines
 *
 * ## Contract
 *
 * - `ResolveDefines` returns the JSON map from `__LAND_DEFINES__` verbatim:
 *   when the Rust provider supplied a map, the TypeScript mirror passes it
 *   through and decides no value.
 * - Without `__LAND_DEFINES__`, the mirror derives every row of `DefineTable`
 *   from the environment exactly like `Common::Build::Define::Resolve::Fn`:
 *   `Dev` rows follow `Build::Dev::Provider::Resolve::Fn` /
 *   `Build::Dev::Tracking::Track::Fn`, the `Build` row follows
 *   `Build::Increment::Resolve::Fn`, and `Env` rows are the JSON string of
 *   `Env[Row.Env] ?? Row.Default`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Exercises the resolver only; it does not run a bundler or a service worker.
 */

import { BoundaryError } from "@codeeditorland/common/Target/Function/Boundary.js";

import { describe, expect, it } from "vitest";

import {
	DefineTable,
	ResolveDefines,
} from "../Source/Configuration/Defines.js";

const Defaults = {
	__DEV__: "false",

	__INCREMENT__: '"PRODUCTION-Unversioned"',

	__TRACK_DISPOSABLES__: "false",

	"import.meta.env.Capture": '"true"',

	"import.meta.env.Disable": '""',

	"import.meta.env.DisableUIFixes": '""',

	"import.meta.env.Emit": '"true"',

	"import.meta.env.Pipe": '"http://127.0.0.1:4318"',

	"import.meta.env.Render": '"true"',

	"import.meta.env.Smoke": '""',

	"import.meta.env.Trace": '"all"',
};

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

	it("rejects a malformed or forbidden __LAND_DEFINES__ map", () => {
		expect(() => ResolveDefines({ __LAND_DEFINES__: "{" })).toThrow(
			BoundaryError,
		);

		expect(() =>
			ResolveDefines({ __LAND_DEFINES__: '{"__proto__":1}' }),
		).toThrow(BoundaryError);
	});

	it("derives every table row from a production environment", () => {
		const Resolved = ResolveDefines({ NODE_ENV: "production" });

		expect(Resolved).toEqual(Defaults);

		expect(Object.keys(Resolved).sort()).toEqual(
			DefineTable.map((Row) => Row.Define).sort(),
		);
	});

	it("derives development flags and the build increment", () => {
		const Resolved = ResolveDefines({
			Increment: "digest-42",

			NODE_ENV: "development",
		});

		expect(Resolved["__DEV__"]).toBe("true");

		expect(Resolved["__TRACK_DISPOSABLES__"]).toBe("true");

		expect(Resolved["__INCREMENT__"]).toBe('"DEVELOPMENT-digest-42"');
	});

	it("derives a numeric development increment from the shared clock", () => {
		const Resolved = ResolveDefines({ NODE_ENV: "development" });

		expect(Resolved["__INCREMENT__"]).toMatch(/^"DEVELOPMENT-\d+"$/);
	});

	it("honours explicit dev/tracking overrides and TAURI_ENV_DEBUG", () => {
		expect(
			ResolveDefines({ NODE_ENV: "production", TAURI_ENV_DEBUG: "true" })[
				"__DEV__"
			],
		).toBe("true");

		expect(
			ResolveDefines({ NODE_ENV: "development", __DEV__: "false" })[
				"__DEV__"
			],
		).toBe("false");

		expect(
			ResolveDefines({
				NODE_ENV: "production",

				__TRACK_DISPOSABLES__: "true",
			})["__TRACK_DISPOSABLES__"],
		).toBe("true");
	});

	it("passes Env rows through as JSON literals and keeps defaults for gaps", () => {
		const Resolved = ResolveDefines({
			Capture: "false",

			NODE_ENV: "production",

			Pipe: "http://127.0.0.1:9999",

			Smoke: "1",
		});

		expect(Resolved["import.meta.env.Capture"]).toBe('"false"');

		expect(Resolved["import.meta.env.Pipe"]).toBe(
			'"http://127.0.0.1:9999"',
		);

		expect(Resolved["import.meta.env.Smoke"]).toBe('"1"');

		expect(Resolved["import.meta.env.Render"]).toBe('"true"');

		expect(Resolved["import.meta.env.Disable"]).toBe('""');
	});
});
