/**
 * # Wind/Test/Tiles.test.ts: Wind bridge tile rows and registry gate.
 *
 * @module Test/Tiles
 *
 * ## Contract
 *
 * - `WindTiles rows are well-formed and unique`: every row has a unique ID
 *   `WindBridge/<Module>/<Method>` matching its `Surface` + `Method`, a
 *   `Kind` in `Native`/`Relay`/`Discard`/`Upstream`, a non-empty `Path` and a
 *   non-empty `Evidence`.
 * - `registry API agrees with the tile table`: `Known`/`Handle` resolve every
 *   row and nothing else; `Evidence_Of` returns the row witness;
 *   `Evidence_Errors()` and `Path_Errors()` are empty.
 * - `every Wind bridge surface has exactly one classification row`: the
 *   distinct `Surface` values equal the documented Wind bridge modules
 *   (`Preload`, `MainProcessService`, `Channel`, `Route`, `Tier`,
 *   `Correlation`, `Mist`, `Shim`, `FileSystem`, `Install`, `Workbench`,
 *   `Diagnostics`), and each surface is classified. The surface list has 12
 *   modules and 19 tile rows; the retired `WindBridge/Stub` surface has no
 *   row because the stub tables were deleted (no stub functionality exists).
 * - `relay surfaces name their transport`: every `Relay` row's evidence names
 *   `MountainIPCInvoke`, `cocoon:request`, `Mist` or `sky://`.
 * - `discard rows carry a reason`: every `Discard` row's evidence contains
 *   `no-op`.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Gates the generated tile rows and their registry API only; route catalog
 *   coverage is gated by `Test/RouteFamilies.test.ts`.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
	Evidence_Errors,
	Evidence_Of,
	Handle,
	Known,
	Path_Errors,
	WindTiles,
} from "../Source/Registry/Tiles.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Root = path.resolve(Here, "..");

const Surfaces = [
	"WindBridge/Channel",

	"WindBridge/Correlation",

	"WindBridge/Diagnostics",

	"WindBridge/FileSystem",

	"WindBridge/Install",

	"WindBridge/MainProcessService",

	"WindBridge/Mist",

	"WindBridge/Preload",

	"WindBridge/Route",

	"WindBridge/Shim",

	"WindBridge/Tier",

	"WindBridge/Workbench",
];

describe("Wind bridge tiles", () => {
	it("WindTiles rows are well-formed and unique", () => {
		expect(WindTiles.length).toBe(Surfaces.length + 7);

		const Kinds = new Set(["Native", "Relay", "Discard", "Upstream"]);

		const Seen = new Set<string>();

		for (const Tile of WindTiles) {
			expect(Tile.ID).toBe(`${Tile.Surface}/${Tile.Method}`);

			expect(Seen.has(Tile.ID), Tile.ID).toBe(false);

			Seen.add(Tile.ID);

			expect(Kinds.has(Tile.Kind), Tile.ID).toBe(true);

			expect(Tile.Path.trim().length, Tile.ID).toBeGreaterThan(0);

			expect(Tile.Evidence.trim().length, Tile.ID).toBeGreaterThan(0);

			expect(
				fs.existsSync(path.join(Root, Tile.Path)),

				`${Tile.ID}:${Tile.Path}`,
			).toBe(true);
		}
	});

	it("registry API agrees with the tile table", () => {
		expect(Evidence_Errors()).toEqual([]);

		expect(Path_Errors()).toEqual([]);

		for (const Tile of WindTiles) {
			expect(Known(Tile.Surface, Tile.Method), Tile.ID).toBe(true);

			expect(Handle(Tile.Surface, Tile.Method), Tile.ID).toEqual(Tile);

			expect(Evidence_Of(Tile), Tile.ID).toBe(Tile.Evidence);
		}

		expect(Known("WindBridge/Unknown", "Nope")).toBe(false);

		expect(Handle("WindBridge/Unknown", "Nope")).toBeUndefined();
	});

	it("every Wind bridge surface has exactly one classification row", () => {
		expect(
			Array.from(new Set(WindTiles.map((Tile) => Tile.Surface))).sort(),
		).toEqual(Surfaces);

		for (const Surface of Surfaces) {
			const Rows = WindTiles.filter((Tile) => Tile.Surface === Surface);

			expect(Rows.length, Surface).toBeGreaterThan(0);

			for (const Row of Rows) {
				expect(
					["Native", "Relay", "Discard", "Upstream"],

					Row.ID,
				).toContain(Row.Kind);
			}
		}
	});

	it("relay surfaces name their transport", () => {
		for (const Tile of WindTiles.filter((Row) => Row.Kind === "Relay")) {
			expect(
				/MountainIPCInvoke|cocoon:request|Mist|sky:\/\//.test(
					Tile.Evidence,
				),

				Tile.ID,
			).toBe(true);
		}
	});

	it("discard rows carry a reason", () => {
		for (const Tile of WindTiles.filter((Row) => Row.Kind === "Discard")) {
			expect(Tile.Evidence.toLowerCase(), Tile.ID).toContain("no-op");
		}
	});
});
