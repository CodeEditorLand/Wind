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
