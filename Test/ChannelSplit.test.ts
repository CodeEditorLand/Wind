/**
 * # Wind/Test/ChannelSplit.test.ts: generated Channel split parity and lazy startup boundary.
 *
 * @module Test/ChannelSplit
 *
 * ## Contract
 *
 * - `Channel.ts` keeps the full table values and order: its default export
 *   equals `Channel.Table.ts`.
 * - `compact constants match the full table projection`: `ChannelRoutePrefixes`
 *   equals the unique wire prefixes computed from the full table with
 *   `Wire.slice(0, Wire.indexOf(":"))`; each startup channel constant equals its
 *   full-table wire.
 * - `Channel.ts` re-exports the compact constants used by startup consumers.
 *
 * ## Limits
 *
 * - Runtime checks over the generated TypeScript modules only; the startup
 *   static-import split is owned by the generator/bundle boundary checks, not by
 *   a test source scan.
 */

import { describe, expect, it } from "vitest";

import * as ChannelConstants from "../Source/IPC/Channel.Constants.js";
import Channel from "../Source/IPC/Channel.js";
import * as ChannelModule from "../Source/IPC/Channel.js";
import ChannelTable from "../Source/IPC/Channel.Table.js";

describe("generated Channel split", () => {
	it("Channel.ts barrel keeps the full table values and order", () => {
		expect(Channel).toBe(ChannelTable);

		expect(Object.keys(Channel)).toEqual(Object.keys(ChannelTable));

		expect(Object.entries(Channel)).toEqual(Object.entries(ChannelTable));

		expect(Channel.WindowGetZoom).toBe("window:getZoom");
	});

	it("compact constants match the full table projection", () => {
		const Table = ChannelTable as unknown as Record<string, string>;

		const ExpectedPrefixes = [
			...new Set(
				Object.values(Table).map((Wire) =>
					Wire.slice(0, Wire.indexOf(":")),
				),
			),
		];

		expect([...ChannelConstants.ChannelRoutePrefixes]).toEqual(
			ExpectedPrefixes,
		);

		expect(ChannelConstants.WindowGetZoom).toBe(Table.WindowGetZoom);

		expect(ChannelConstants.WindowSetZoom).toBe(Table.WindowSetZoom);

		expect(ChannelConstants.CocoonExtensionHostMessage).toBe(
			Table.CocoonExtensionHostMessage,
		);

		expect(ChannelConstants.CocoonExtensionHostReply).toBe(
			Table.CocoonExtensionHostReply,
		);
	});

	it("Channel.ts re-exports the compact module", () => {
		const Main = ChannelModule as unknown as Record<string, unknown>;

		for (const Name of [
			"ChannelRoutePrefixes",

			"WindowGetZoom",

			"WindowSetZoom",

			"CocoonExtensionHostMessage",

			"CocoonExtensionHostReply",
		] as const) {
			expect(Main[Name], Name).toBe(
				(ChannelConstants as unknown as Record<string, unknown>)[Name],
			);
		}
	});
});
