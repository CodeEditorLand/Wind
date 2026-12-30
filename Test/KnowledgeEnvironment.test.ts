/**
 * # Wind/Test/KnowledgeEnvironment.test.ts: VS Code channel functionality as Wind consumes it.
 *
 * @module Test/KnowledgeEnvironment
 *
 * ## Contract
 *
 * - The knowledge-extraction tests live in the consuming package (Wind) and
 *   exercise the functionality the store-derived mirrors drive, not the
 *   extractor:
 *   - `ResolveRoute` resolves VS Code channel ids through the generated
 *     `Channel`/`ChannelRouteMap` mirrors (alias, prefix, predicate, miss);
 *   - `SwallowMap.decide` routes VS Code main-process channels by owner
 *     (`file:read` -> Mountain, `$setStatusBarMessage` -> Wind, `$scm:` ->
 *     Cocoon, `telemetry:*` -> DISCARD, unknown -> PASSTHROUGH);
 *   - `TierOf(WindRoute, "IPC")` and the generated `Tier` table resolve to
 *     string tier values.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Exercises the generated mirrors in-process; it does not start Mountain.
 * - `SwallowMap.loadDefaults()` reads the `SwallowPolicy` rows of
 *   `Transport/Generated/SurfaceDescriptor.ts`, so the ruleset follows the
 *   generated SurfaceDescriptor projection when the provider policy changes.
 */

import { describe, expect, it } from "vitest";

import { TierOf, WindRoute } from "../Source/Configuration/Route.js";

import ResolveRoute from "../Source/IPC/ChannelRoute.js";

import SwallowMap from "../Source/Shim/SwallowMap.js";

import Tier from "../Source/Utility/Tier.js";

describe("VS Code channel functionality (Wind)", () => {
	it("resolves VS Code channel ids through the generated mirrors", () => {
		expect(ResolveRoute("localFilesystem")).toBe("file");

		expect(ResolveRoute("localGit")).toBe("git");

		expect(ResolveRoute("extensionGallery")).toBe("extensions");

		expect(ResolveRoute("commands")).toBe("commands");

		expect(ResolveRoute("localPty")).toBe("localPty");

		expect(ResolveRoute("not-a-real-channel")).toBeNull();
	});

	it("routes VS Code main-process channels by owner", () => {
		SwallowMap.loadDefaults();

		expect(SwallowMap.decide("file:read")).toMatchObject({
			action: "SWALLOW",
			redirectTo: "Mountain",
		});

		expect(SwallowMap.decide("$setStatusBarMessage")).toMatchObject({
			action: "SWALLOW",
			redirectTo: "Wind",
		});

		expect(SwallowMap.decide("$scm:")).toMatchObject({
			action: "SWALLOW",
			redirectTo: "Cocoon",
		});

		expect(SwallowMap.decide("telemetry:event")).toMatchObject({
			action: "DISCARD",
		});

		expect(SwallowMap.decide("unknown:method")).toMatchObject({
			action: "PASSTHROUGH",
		});
	});

	it("resolves tier values from the generated Tier table", () => {
		expect(typeof TierOf(WindRoute, "IPC")).toBe("string");

		expect(typeof (Tier as Record<string, string>).IPC).toBe("string");
	});
});
