/**
 * # Wind/Test/GeneratedSurface.test.ts: pins the generated surface tree
 *
 * @module GeneratedSurface Tests
 *
 * ## Contract
 *
 * - Proves the generated `Configuration/Generated/SurfaceTable.ts` registry
 *   indexes every shared row and the authored override scaffold resolves a
 *   generated ID with `Passthrough`/`Generated` defaults.
 * - Proves the generated typed tables (`Policy.ts`, `Shortcuts.ts`, `UI.ts`,
 *   `Protocol.ts`) index every row, expose matching counts and are re-exported
 *   by `Module.ts`.
 *
 * ## Limits
 *
 * - Reads the committed generated tree; it does not invoke `Water Emit`.
 * - Does not assert the exact row count so the shared table can grow.
 */

import { describe, expect, it } from "vitest";

import * as Module from "../Configuration/Generated/Module.js";
import {
	FindPolicy,
	POLICY_BY_SURFACE,
	POLICY_SURFACES,
	POLICY_TABLE,
} from "../Configuration/Generated/Policy.js";
import {
	FindShape,
	PROTOCOL_COUNTS,
	PROTOCOL_METHODS,
	PROTOCOL_SHAPE_BY_NAME,
	PROTOCOL_SHAPES,
} from "../Configuration/Generated/Protocol.js";
import {
	FindShortcuts,
	SHORTCUT_SURFACES,
	SHORTCUT_TABLE,
} from "../Configuration/Generated/Shortcuts.js";
import {
	FindSurface,
	SURFACE_BY_ID,
	SURFACE_IDS,
	SURFACE_TABLE,
} from "../Configuration/Generated/SurfaceTable.js";
import {
	FindScenario,
	UI_BY_ID,
	UI_COUNTS,
	UI_SCENARIOS,
} from "../Configuration/Generated/UI.js";
import { OVERRIDES, ResolveSurface } from "../Configuration/Override/Module.js";

/** Suite proving the generated surface registry and override scaffold agree. */
describe("GeneratedSurface", () => {
	/** Asserts every generated row is reachable through the typed registry. */
	it("registers every shared surface row", () => {
		expect(SURFACE_TABLE.length).toBeGreaterThan(0);

		expect(SURFACE_IDS.length).toBe(SURFACE_TABLE.length);

		for (const Row of SURFACE_TABLE) {
			expect(FindSurface(Row.id)).toBe(Row);

			expect(SURFACE_BY_ID[Row.id]).toBe(Row);
		}
	});

	/** Asserts the override scaffold resolves a generated ID with defaults. */
	it("resolves a generated surface with override defaults", () => {
		const First = SURFACE_TABLE[0];

		expect(First).toBeDefined();

		if (First === undefined) {
			return;
		}

		const Resolved = ResolveSurface(First.id);

		expect(Resolved?.entry).toBe(First);

		expect(Resolved?.provider).toBe("Passthrough");

		expect(Resolved?.state).toBe("Generated");

		expect(OVERRIDES).toEqual([]);
	});

	/** Asserts the policy table indexes every surface and stays sorted. */
	it("registers every policy surface row", () => {
		expect(POLICY_TABLE.length).toBeGreaterThan(0);

		expect(POLICY_SURFACES.length).toBe(POLICY_TABLE.length);

		const Surfaces = POLICY_TABLE.map((Row) => Row.surface);

		expect(Surfaces).toEqual([...Surfaces].sort());

		for (const Row of POLICY_TABLE) {
			expect(FindPolicy(Row.surface)).toBe(Row);

			expect(POLICY_BY_SURFACE[Row.surface]).toBe(Row);
		}
	});

	/** Asserts the shortcut table groups every row under a known surface. */
	it("registers every shortcut row", () => {
		expect(SHORTCUT_TABLE.length).toBeGreaterThan(0);

		const Surfaces = [...new Set(SHORTCUT_TABLE.map((Row) => Row.surface))];

		expect(SHORTCUT_SURFACES).toEqual(Surfaces);

		for (const Surface of SHORTCUT_SURFACES) {
			const Rows = FindShortcuts(Surface);

			expect(Rows.length).toBeGreaterThan(0);

			for (const Row of Rows) {
				expect(Row.surface).toBe(Surface);

				expect(SHORTCUT_TABLE).toContain(Row);
			}
		}
	});

	/** Asserts the UI table indexes every scenario and its counts agree. */
	it("registers every UI scenario row and count", () => {
		expect(UI_SCENARIOS.length).toBeGreaterThan(0);

		expect(UI_COUNTS.scenarios).toBe(UI_SCENARIOS.length);

		expect(UI_COUNTS.commands + UI_COUNTS.menus + UI_COUNTS.views).toBe(
			UI_COUNTS.scenarios,
		);

		expect(
			UI_SCENARIOS.filter((Row) => Row.kind === "command").length,
		).toBe(UI_COUNTS.commands);

		expect(UI_SCENARIOS.filter((Row) => Row.kind === "menu").length).toBe(
			UI_COUNTS.menus,
		);

		expect(UI_SCENARIOS.filter((Row) => Row.kind === "view").length).toBe(
			UI_COUNTS.views,
		);

		for (const Row of UI_SCENARIOS) {
			expect(FindScenario(Row.id)).toBe(Row);

			expect(UI_BY_ID[Row.id]).toBe(Row);
		}
	});

	/** Asserts the protocol table indexes every shape, method and count. */
	it("registers every protocol shape and method row", () => {
		expect(PROTOCOL_SHAPES.length).toBeGreaterThan(0);

		expect(PROTOCOL_COUNTS.shapeMethods).toBe(PROTOCOL_SHAPES.length);

		expect(PROTOCOL_COUNTS.shapes).toBeLessThanOrEqual(
			PROTOCOL_SHAPES.length,
		);

		expect(
			PROTOCOL_SHAPES.reduce((Total, Row) => Total + Row.methodCount, 0),
		).toBe(PROTOCOL_METHODS.length);

		for (const Row of PROTOCOL_SHAPES) {
			expect(FindShape(Row.name)).toBe(Row);

			expect(PROTOCOL_SHAPE_BY_NAME[Row.name]).toBe(Row);

			expect(Row.methodCount).toBe(Row.methods.length);
		}

		for (const Row of PROTOCOL_METHODS) {
			const Shape = PROTOCOL_SHAPE_BY_NAME[Row.shape];

			expect(Shape).toBeDefined();

			expect(Shape?.methods).toContain(Row.method);
		}
	});

	/** Asserts `Module.ts` re-exports every generated typed table. */
	it("re-exports every generated typed table", () => {
		expect(Module.POLICY_TABLE).toBe(POLICY_TABLE);

		expect(Module.PROTOCOL_SHAPES).toBe(PROTOCOL_SHAPES);

		expect(Module.SHORTCUT_TABLE).toBe(SHORTCUT_TABLE);

		expect(Module.SURFACE_TABLE).toBe(SURFACE_TABLE);

		expect(Module.UI_SCENARIOS).toBe(UI_SCENARIOS);
	});
});
