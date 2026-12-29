/**
 * # Wind/Test/RouteTier.test.ts: the generated ChannelRouteTier mirror's environment.
 *
 * @module Test/RouteTier
 *
 * ## Contract
 *
 * - `ChannelRouteTier` is the generated mirror of Common's `Route::Tier`
 *   (`../IPC/ChannelRouteMap.js`); this test checks it against the
 *   environment it lives in, not its own behaviour:
 *   - every capability it names is a key of the generated `Utility/Tier.ts`
 *     table (`Tier<Capability>`);
 *   - every prefix it names is a route prefix `ResolveRoute` can return -
 *     a wire namespace from `IPC/Channel.Table.ts`, an alias target, or a predicate
 *     prefix from `ChannelRouteMap.ts`.
 * - Reports (does not fail on) the reachable prefixes that carry no tier row:
 *   those fall to `TierIPC`, and the list is the uncovered set to review as
 *   the table grows.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads the generated mirrors only; it does not start a Mountain process.
 * - A prefix reachable only through a channel id that is neither a wire
 *   namespace, alias target nor predicate prefix is not checked.
 */

import { describe, expect, it } from "vitest";

import Channel from "../Source/IPC/Channel.js";

import {
	ChannelRouteAlias,
	ChannelRouteTier,
	RoutePredicatePrefixes,
} from "../Source/IPC/ChannelRouteMap.js";

import Tier from "../Source/Utility/Tier.js";

/** Every route prefix the registry and its route metadata can name. */
function ReachablePrefixes(): Set<string> {
	const Prefixes = new Set<string>();

	for (const Wire of Object.values(Channel as Record<string, string>)) {
		Prefixes.add(Wire.split(":")[0]);
	}

	for (const Target of Object.values(ChannelRouteAlias)) {
		Prefixes.add(Target);
	}

	for (const Prefix of RoutePredicatePrefixes) {
		Prefixes.add(Prefix);
	}

	return Prefixes;
}

describe("ChannelRouteTier environment", () => {
	it("names only capabilities the generated Tier table declares", () => {
		const Tiers = Tier as Record<string, string>;

		for (const [Prefix, Capability] of Object.entries(ChannelRouteTier)) {
			expect(
				Object.prototype.hasOwnProperty.call(Tiers, Capability),

				`prefix ${Prefix} names unknown capability ${Capability}`,
			).toBe(true);

			expect(
				typeof Tiers[Capability],

				`capability ${Capability} resolves to a string tier value`,
			).toBe("string");
		}
	});

	it("names only prefixes the channel registry can reach", () => {
		const Reachable = ReachablePrefixes();

		for (const Prefix of Object.keys(ChannelRouteTier)) {
			expect(
				Reachable.has(Prefix),

				`tier prefix ${Prefix} is not a wire namespace, alias target or predicate prefix`,
			).toBe(true);
		}
	});

	it("reports reachable prefixes without a tier row", () => {
		const Uncovered = [...ReachablePrefixes()]
			.filter((Prefix) => !(Prefix in ChannelRouteTier))
			.sort();

		// The uncovered set falls to TierIPC; it is reported, not asserted empty.
		console.log(
			`route prefixes without a tier row (${Uncovered.length}): ${Uncovered.join(", ")}`,
		);

		expect(Array.isArray(Uncovered)).toBe(true);
	});
});
