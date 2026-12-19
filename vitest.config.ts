/**
 * # Wind/vitest.config.ts: vitest configuration for the Wind suite
 *
 * @module Wind/vitest.config
 *
 * ## Contract
 *
 * - Defines `__DEV__` as `"true"`, `__INCREMENT__` as `"test"` and `__TRACK_DISPOSABLES__` as `"true"` for every test.
 * - Includes only `.test.ts` files under `Test/` recursively.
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
	},

	test: {
		include: ["Test/**/*.test.ts"],
	},
});
