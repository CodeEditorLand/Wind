/**
 * # Wind/vitest.config.ts: vitest configuration for the Wind suite
 *
 * @module Wind/vitest.config
 *
 * ## Contract
 *
 * - Defines `__DEV__` as `"true"`, `__INCREMENT__` as `"test"`, `__TRACK_DISPOSABLES__` as `"true"` and `__LandTier_Shim__` as `"None"` (the production default) for every test.
 * - Includes only `.test.ts` files under `Test/` recursively.
 * - Pins the transform tsconfig to `./tsconfig.check.json` so Vite's oxc transform reads the Wind project config (and its `Test` include) instead of discovering a workspace-level `jsconfig.json`.
 *
 * ## Limits
 *
 * - Does not configure coverage, environment or path aliases; defaults apply.
 * - Tests outside `Test/` are not collected.
 */

import { defineConfig } from "vitest/config";

export default defineConfig({
	define: {
		__DEV__: "true",

		__INCREMENT__: '"test"',

		__TRACK_DISPOSABLES__: "true",

		__LandTier_Shim__: '"None"',
	},

	test: {
		include: ["Test/**/*.test.ts"],
	},

	tsconfig: "./tsconfig.check.json",
});
