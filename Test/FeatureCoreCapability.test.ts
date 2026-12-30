/**
 * # Wind/Test/FeatureCoreCapability.test.ts: Tauri main-process tiers load the compact capability vocabulary.
 *
 * @module Test/FeatureCoreCapability
 *
 * ## Contract
 *
 * - `_TierWebSocket.ts`, `_TierIPC.ts` and `TauriChannel.ts` import the compact
 *   `@codeeditorland/common/Generated/FeatureCore/Capability.js` module and
 *   never the full `Runtime.js` profile/feature tables.
 * - The tier defaults resolve through `CapabilityDefault.IPC` (`"Mountain"`) and
 *   `CapabilityDefault.WebSocket` (`"Disabled"`).
 *
 * ## Limits
 *
 * - Static import assertions plus compact-module value checks; tier routing
 *   behavior is covered by `Tier.test.ts`.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { CapabilityDefault } from "@codeeditorland/common/Generated/FeatureCore/Capability.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const ServiceDirectory = path.resolve(
	Here,

	"..",

	"Source",

	"Service",

	"TauriMainProcessService",
);

const Read = (...Parts: string[]): string =>
	fs.readFileSync(path.join(ServiceDirectory, ...Parts), "utf8");

describe("TauriMainProcessService capability imports", () => {
	it("loads the compact capability module instead of the full runtime tables", () => {
		for (const Module of [
			"Tier/_TierWebSocket.ts",

			"Tier/_TierIPC.ts",

			"Service/TauriChannel.ts",
		]) {
			const Source = Read(...Module.split("/"));

			expect(Source).toContain(
				"@codeeditorland/common/Generated/FeatureCore/Capability.js",
			);

			expect(Source).not.toContain(
				"@codeeditorland/common/Generated/FeatureCore/Runtime.js",
			);
		}
	});

	it("defaults the IPC and WebSocket tiers to the compact capability defaults", () => {
		expect(Read("Tier", "_TierIPC.ts")).toContain("CapabilityDefault.IPC");

		expect(Read("Tier", "_TierWebSocket.ts")).toContain(
			"CapabilityDefault.WebSocket",
		);

		expect(Read("Service", "TauriChannel.ts")).toContain(
			"CapabilityDefault.WebSocket",
		);

		expect(CapabilityDefault.IPC).toBe("Mountain");

		expect(CapabilityDefault.WebSocket).toBe("Disabled");
	});
});
