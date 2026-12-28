/**
 * # Wind/vitest.config.ts: vitest configuration for the Wind suite
 *
 * @module Wind/vitest.config
 *
 * ## Contract
 *
 * - Defines `__DEV__` as `"true"`, `__INCREMENT__` as `"test"` and `__TRACK_DISPOSABLES__` as `"true"` for every test.
 * - Includes only `.test.ts` files under `Test/` recursively.
 * - Pins the transform tsconfig to `./tsconfig.check.json` so Vite's oxc transform reads the Wind project config (and its `Test` include) instead of discovering a workspace-level `jsconfig.json`.
 *
 * ## Limits
 *
 * - Resolves `@codeeditorland/common/Target/Function` to the authored Common TypeScript source so tests do not depend on a built `Common/Target` tree; other aliases, coverage and environment defaults apply.
 * - Tests outside `Test/` are not collected.
 */

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
	define: {
		__DEV__: "true",

		__INCREMENT__: '"test"',

		__TRACK_DISPOSABLES__: "true",
	},

	resolve: {
		alias: {
			"@codeeditorland/common/Target/Function": fileURLToPath(
				new URL("../Common/TypeScript/Function", import.meta.url),
			),
			"@codeeditorland/common/Generated": fileURLToPath(
				new URL("../Common/TypeScript/Generated", import.meta.url),
			),
		},
	},

	test: {
		include: ["Test/**/*.test.ts"],
	},

	tsconfig: "./tsconfig.check.json",
});
