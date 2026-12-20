/**
 * # Wind/Test/EmbeddedAssets.test.ts: embedded vscode-file path gate.
 *
 * @module Test/EmbeddedAssets
 *
 * ## Contract
 *
 * - `ResolveVSCodeFilePath maps vscode-app URLs under AppRoot`: a
 *   `vscode-app` host joins the decoded pathname onto `AppRoot` (trailing
 *   slash stripped, percent-encoded path decoded); another host keeps the
 *   decoded pathname; a `vscode-app` URL with no `AppRoot` yields `Path: null`
 *   (the handler answers 404).
 * - `embedded family routes select the embedded plan`: R30/R31/R39/R43 are
 *   `RendererPlan(Route).Embedded === true` with `Bridge: "TauriChannelClient"`;
 *   R40 (offline) and R1 (server) are not embedded.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - The end-to-end `fetch("vscode-file://...")` path through `NetworkProxy`
 *   (Tauri invoke `Channel.FileRead`, 404 on failure) is covered by
 *   `Test/ShimInterceptors.test.ts`; this gate pins the path resolution helper
 *   and the embedded route plans.
 */

import { describe, expect, it } from "vitest";

import { RendererPlan, ResolveRoute } from "../Source/Configuration/Route.js";
import { ResolveVSCodeFilePath } from "../Source/Shim/NetworkProxy.js";

describe("Wind embedded vscode-file assets", () => {
	it("ResolveVSCodeFilePath maps vscode-app URLs under AppRoot", () => {
		expect(
			ResolveVSCodeFilePath(
				"vscode-file://vscode-app/static/a.js",
				"/App",
			),
		).toEqual({
			Host: "vscode-app",

			Path: "/App/static/a.js",

			Relative: "/static/a.js",
		});

		expect(
			ResolveVSCodeFilePath(
				"vscode-file://vscode-app/static/a.js",
				"/App/",
			),
		).toMatchObject({ Path: "/App/static/a.js" });

		expect(
			ResolveVSCodeFilePath(
				"vscode-file://vscode-app/out/vs/workbench/Workbench%20Main.js",

				"/App",
			),
		).toMatchObject({ Path: "/App/out/vs/workbench/Workbench Main.js" });

		expect(
			ResolveVSCodeFilePath(
				"vscode-file://cdn.example/static/a.js",
				"/App",
			),
		).toEqual({
			Host: "cdn.example",

			Path: "/static/a.js",

			Relative: "/static/a.js",
		});

		expect(
			ResolveVSCodeFilePath("vscode-file://vscode-app/static/a.js", null),
		).toMatchObject({ Host: "vscode-app", Path: null });
	});

	it("embedded family routes select the embedded plan", () => {
		for (const Id of ["R30", "R31", "R39", "R43"]) {
			const Plan = RendererPlan(ResolveRoute({ LandRoute: Id }));

			expect(Plan.Embedded, Id).toBe(true);

			expect(Plan.Bridge, Id).toBe("TauriChannelClient");

			expect(Plan.Renderer, Id).toBe("TauriChannel");
		}

		expect(RendererPlan(ResolveRoute({ LandRoute: "R40" })).Embedded).toBe(
			false,
		);

		expect(RendererPlan(ResolveRoute({ LandRoute: "R1" })).Embedded).toBe(
			false,
		);
	});
});
