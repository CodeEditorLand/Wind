/**
 * # Wind/Test/FeatureCoreCapability.test.ts: Tauri main-process tiers share the compact capability vocabulary.
 *
 * @module Test/FeatureCoreCapability
 *
 * ## Contract
 *
 * - `CapabilityDefault.IPC` (`"Mountain"`) and `CapabilityDefault.WebSocket`
 *   (`"Disabled"`) are the compact vocabulary the Tauri main-process tier
 *   defaults resolve through.
 *
 * ## Limits
 *
 * - Runtime value checks over the generated compact capability module; the
 *   startup import-split (compact capability module, never the full Runtime
 *   tables) is owned by the generator/freshness gate, and tier routing behavior
 *   by `Tier.test.ts`.
 */

import { CapabilityDefault } from "@codeeditorland/common/Generated/FeatureCore/Capability.js";
import { describe, expect, it } from "vitest";

describe("TauriMainProcessService capability vocabulary", () => {
	it("exposes the compact capability defaults", () => {
		expect(CapabilityDefault.IPC).toBe("Mountain");

		expect(CapabilityDefault.WebSocket).toBe("Disabled");
	});
});
