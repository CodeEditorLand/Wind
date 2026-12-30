/**
 * # Wind/Test/ChannelSplit.test.ts: generated Channel split parity and lazy startup boundary.
 *
 * @module Test/ChannelSplit
 *
 * ## Contract
 *
 * - `Channel.ts barrel keeps the full table values and order`: the default export from `Channel.ts` equals `Channel.Table.ts` and preserves every key/wire in order.
 * - `compact constants match the full table projection`: `ChannelRoutePrefixes` equals the unique wire prefixes computed from the full table with `Wire.slice(0, Wire.indexOf(":"))`; each startup channel constant equals its full-table wire.
 * - `Channel.ts re-exports the compact module`: named exports from `Channel.ts` equal `Channel.Constants.ts` exports.
 * - `startup consumers import only the compact module`: `Preload.ts`, `AcquireExtensionHostPort.ts` and `ChannelRoute.ts` statically import `Channel.Constants.js` and never `Channel.js` or `Channel.Table.js`; their static import closures exclude the full table.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads the generated TypeScript modules and startup source text; it does not start a Tauri host or bundle the app.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import Channel from "../Source/IPC/Channel.js";

import * as ChannelModule from "../Source/IPC/Channel.js";

import * as ChannelConstants from "../Source/IPC/Channel.Constants.js";

import ChannelTable from "../Source/IPC/Channel.Table.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Root = path.resolve(Here, "..");

const Read = (...Parts: string[]): string =>
	fs.readFileSync(path.join(Root, "Source", ...Parts), "utf8");

/** Resolve every static relative import/export reachable from one entry. */
function StaticClosure(Entry: string): Set<string> {
	const Seen = new Set<string>();

	const Stack = [path.resolve(Entry)];

	while (Stack.length > 0) {
		const At = Stack.pop()!;

		if (Seen.has(At)) continue;

		Seen.add(At);

		const Text = fs.readFileSync(At, "utf8");

		const StaticImport =
			/(?:^|\n)\s*(?:import|export)\s+(?:type\s+)?(?:[^;]*?\s+from\s+)?["'](\.[^"']+)["']/g;

		for (const Match of Text.matchAll(StaticImport)) {
			const Base = path.resolve(path.dirname(At), Match[1]!);

			const Next = [
				Base.replace(/\.js$/, ".ts"),

				Base + ".ts",

				Base,
			].find((Each) => fs.existsSync(Each));

			if (Next) Stack.push(Next);
		}
	}

	return Seen;
}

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

	it("startup consumers import only the compact module", () => {
		const Consumers = [
			["Preload.ts", ["Preload.ts"], ["WindowGetZoom", "WindowSetZoom"]],
			[
				"AcquireExtensionHostPort.ts",
				["Function", "MessagePort", "AcquireExtensionHostPort.ts"],
				["CocoonExtensionHostMessage", "CocoonExtensionHostReply"],
			],
			[
				"ChannelRoute.ts",
				["IPC", "ChannelRoute.ts"],
				["ChannelRoutePrefixes"],
			],
		] as const;

		for (const [Name, Parts, Names] of Consumers) {
			const Text = Read(...Parts);

			expect(Text, Name).toContain("Channel.Constants.js");

			expect(Text, Name).not.toMatch(/["'][^"']*Channel\.js["']/);

			expect(Text, Name).not.toMatch(/["'][^"']*Channel\.Table\.js["']/);

			for (const Symbol of Names) {
				expect(Text, `${Name}:${Symbol}`).toContain(Symbol);
			}
		}

		const FullTable = path.join(Root, "Source", "IPC", "Channel.Table.ts");

		const Barrel = path.join(Root, "Source", "IPC", "Channel.ts");

		const Compact = path.join(
			Root,

			"Source",

			"IPC",

			"Channel.Constants.ts",
		);

		for (const Entry of [
			path.join(Root, "Source", "Preload.ts"),

			path.join(Root, "Source", "IPC", "ChannelRoute.ts"),
		]) {
			const Closure = StaticClosure(Entry);

			expect(Closure.has(FullTable), Entry).toBe(false);

			expect(Closure.has(Barrel), Entry).toBe(false);

			expect(Closure.has(Compact), Entry).toBe(true);
		}
	});
});
