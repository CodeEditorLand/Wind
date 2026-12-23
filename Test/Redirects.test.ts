/**
 * # Wind/Test/Redirects.test.ts: swallowed-family RedirectBus handler gate.
 *
 * @module Test/Redirects
 *
 * ## Contract
 *
 * - `RegisterServiceRedirects registers only families with a Mountain handler`:
 *   handlers exist for `configuration:`, `keybinding:`, `notification:`,
 *   `product:`, `extensionGallery:`, `extensionsGallery:`, the dialog methods,
 *   `$setStatusBarMessage`, `$disposeStatusBarMessage`, `statusbar:`, `theme:`
 *   and `workbenchTheme:`.
 * - `product and gallery families forward to MountainIPCInvoke`: the
 *   intercepted method and parameter array reach `MountainIPCInvoke`
 *   unchanged.
 * - `theme aliases forward to the real themes handlers`: `theme:getActive` and
 *   `workbenchTheme:set` invoke `MountainIPCInvoke` with `themes:getActive` /
 *   `themes:set` and the original params.
 * - `statusbar families forward to DispatchFrontendCommand`: a single object
 *   argument is unwrapped for `$statusBar:set-entry`; positional arguments and
 *   `$setStatusBarMessage`/`$disposeStatusBarMessage` keep the array.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `@tauri-apps/api/core` `invoke`; no real Mountain process is
 *   exercised.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import RegisterServiceRedirects from "../Source/Shim/ServiceRedirects.js";

import { RedirectBus } from "../Source/Shim/RedirectBus.js";

const Invoke = vi.hoisted(() =>
	vi.fn(
		async (
			_Command: string,

			_Args?: Record<string, unknown>,
		): Promise<unknown> => null,
	),
);

vi.mock("@tauri-apps/api/core", () => ({ invoke: Invoke }));

const Patterns = [
	"configuration:",

	"keybinding:",

	"notification:",

	"product:",

	"extensionGallery:",

	"extensionsGallery:",

	"dialog:showOpenDialog",

	"dialog:showSaveDialog",

	"showOpenDialog",

	"showSaveDialog",

	"$setStatusBarMessage",

	"$disposeStatusBarMessage",

	"statusbar:",

	"theme:",

	"workbenchTheme:",
];

afterEach(() => {
	for (const Pattern of Patterns) RedirectBus.unregister(Pattern);

	Invoke.mockClear();
});

describe("Wind service redirects", () => {
	it("registers only families with a Mountain handler", () => {
		RegisterServiceRedirects();

		for (const Pattern of Patterns) {
			expect(RedirectBus.hasHandler(Pattern), Pattern).toBe(true);
		}

		expect(RedirectBus.hasHandler("product:get")).toBe(true);

		expect(RedirectBus.hasHandler("extensionGallery:install")).toBe(true);

		expect(RedirectBus.hasHandler("extensionsGallery:install")).toBe(true);
	});

	it("product and gallery families forward to MountainIPCInvoke unchanged", async () => {
		RegisterServiceRedirects();

		await RedirectBus.route("product:getConfiguration", ["a", { b: 2 }]);

		expect(Invoke).toHaveBeenLastCalledWith("MountainIPCInvoke", {
			method: "product:getConfiguration",

			params: ["a", { b: 2 }],
		});

		await RedirectBus.route(
			"extensionGallery:getExtensionsControlManifest",

			["x"],
		);

		expect(Invoke).toHaveBeenLastCalledWith("MountainIPCInvoke", {
			method: "extensionGallery:getExtensionsControlManifest",

			params: ["x"],
		});

		await RedirectBus.route("extensionsGallery:getManifest", [{ a: 1 }]);

		expect(Invoke).toHaveBeenLastCalledWith("MountainIPCInvoke", {
			method: "extensionsGallery:getManifest",

			params: [{ a: 1 }],
		});
	});

	it("theme aliases forward to the real themes handlers", async () => {
		RegisterServiceRedirects();

		await RedirectBus.route("theme:getActive", []);

		expect(Invoke).toHaveBeenLastCalledWith("MountainIPCInvoke", {
			method: "themes:getActive",

			params: [],
		});

		await RedirectBus.route("workbenchTheme:set", ["dark"]);

		expect(Invoke).toHaveBeenLastCalledWith("MountainIPCInvoke", {
			method: "themes:set",

			params: ["dark"],
		});
	});

	it("statusbar families forward to DispatchFrontendCommand", async () => {
		RegisterServiceRedirects();

		await RedirectBus.route("statusbar:set", [{ id: "x", text: "hi" }]);

		expect(Invoke).toHaveBeenLastCalledWith("DispatchFrontendCommand", {
			Argument: { id: "x", text: "hi" },

			Command: "$statusBar:set-entry",

			argument: { id: "x", text: "hi" },

			command: "$statusBar:set-entry",
		});

		await RedirectBus.route("statusbar:dispose", ["x"]);

		expect(Invoke).toHaveBeenLastCalledWith("DispatchFrontendCommand", {
			Argument: ["x"],

			Command: "$statusBar:dispose-entry",

			argument: ["x"],

			command: "$statusBar:dispose-entry",
		});

		await RedirectBus.route("$setStatusBarMessage", ["msg", "hi"]);

		expect(Invoke).toHaveBeenLastCalledWith("DispatchFrontendCommand", {
			Argument: ["msg", "hi"],

			Command: "$setStatusBarMessage",

			argument: ["msg", "hi"],

			command: "$setStatusBarMessage",
		});

		await RedirectBus.route("$disposeStatusBarMessage", ["msg"]);

		expect(Invoke).toHaveBeenLastCalledWith("DispatchFrontendCommand", {
			Argument: ["msg"],

			Command: "$disposeStatusBarMessage",

			argument: ["msg"],

			command: "$disposeStatusBarMessage",
		});
	});
});
