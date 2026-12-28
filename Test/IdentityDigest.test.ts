/**
 * # Wind/Test/IdentityDigest.test.ts: shared identity and digest adoption gates.
 *
 * @module Test/IdentityDigest
 *
 * ## Contract
 *
 * - `DigestOf hashes UTF-8 text through Common DigestFNV1a32`: standard FNV-1a
 *   32-bit vectors and non-ASCII text equal the shared owner output and stay
 *   deterministic.
 * - `NextgRPCConnectionID mints salted monotonic ids`: `wind-grpc-<salt>-<n>`
 *   shape, one shared salt and increasing counters.
 *
 * ## Limits
 *
 * - No gRPC transport is started; only the id mint and route digest are
 *   exercised.
 */

import { describe, expect, it } from "vitest";

import { DigestFNV1a32 } from "@codeeditorland/common/Target/Function/Digest.js";

import DigestOf from "../Source/Configuration/Route/Resolve/DigestOf.js";

import NextgRPCConnectionID from "../Source/Service/gRPCChannelClient/Endpoint/NextgRPCConnectionID.js";

describe("Wind shared identity and digest", () => {
	it("DigestOf hashes UTF-8 text through Common DigestFNV1a32", () => {
		expect(DigestOf("")).toBe("811c9dc5");

		expect(DigestOf("foobar")).toBe("bf9cf968");

		const Text = "route-λ-✓";

		expect(DigestOf(Text)).toBe(
			DigestFNV1a32(new TextEncoder().encode(Text)),
		);

		expect(DigestOf(Text)).toBe(DigestOf(Text));
	});

	it("NextgRPCConnectionID mints salted monotonic ids", () => {
		const First = NextgRPCConnectionID();

		const Second = NextgRPCConnectionID();

		expect(First).toMatch(/^wind-grpc-[0-9a-f]{8}-\d+$/);

		expect(Second).toMatch(/^wind-grpc-[0-9a-f]{8}-\d+$/);

		const FirstParts = First.split("-");

		const SecondParts = Second.split("-");

		expect(FirstParts[2]).toBe(SecondParts[2]);

		expect(Number(SecondParts[3])).toBeGreaterThan(Number(FirstParts[3]));
	});
});
