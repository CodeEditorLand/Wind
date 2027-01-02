/**
 * # Wind/Test/EmbeddedAssets.test.ts: embedded renderer plan gate.
 *
 * @module Test/EmbeddedAssets
 *
 * ## Contract
 *
 * - `embedded family routes select the embedded plan`: R30/R31/R39/R44 are
 *   `RendererPlan(Route).Embedded === true` with `Bridge: "TauriChannelClient"`;
 *   R40 (offline) and R1 (server) are not embedded.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - `vscode-file://` fetch serving (Rest `Rewrite/Polyfill/FileProtocol.ts`)
 *   is not exercised here; Wind keeps no network shim (Rest owns telemetry
 *   endpoint blocking and the file-protocol polyfill).
 */

import { describe, expect, it } from "vitest";

import { RendererPlan, ResolveRoute } from "../Source/Configuration/Route.js";

describe("Wind embedded assets", () => {
	it("embedded family routes select the embedded plan", () => {
		for (const ID of ["R30", "R31", "R39", "R44"]) {
			const Plan = RendererPlan(ResolveRoute({ LandRoute: ID }));

			expect(Plan.Embedded, ID).toBe(true);

			expect(Plan.Bridge, ID).toBe("TauriChannelClient");

			expect(Plan.Renderer, ID).toBe("TauriChannel");
		}

		expect(RendererPlan(ResolveRoute({ LandRoute: "R40" })).Embedded).toBe(
			false,
		);

		expect(RendererPlan(ResolveRoute({ LandRoute: "R1" })).Embedded).toBe(
			false,
		);
	});
});
