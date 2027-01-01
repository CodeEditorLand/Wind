/**
 * # Wind/Test/UpstreamDeclaration.test.ts: behavior checks for the derived upstream declaration shims.
 *
 * @module Test/UpstreamDeclaration
 *
 * ## Contract
 *
 * - `DerivedDeclarationModules` covers the seven consumed upstream modules (`nls`, `base/common/{charCode,marshallingIds,path,platform,process,uri}`).
 * - `ResolveDeclarationSet("")` selects the active version's generated set with `Decision = "Supported"` and one row per consumed module.
 * - `SelectDeclarationSet(Version)` refuses an unknown version with `Decision = "Unsupported"` and no rows, never guessing a module set.
 * - `CompareDeclarationVersions(Old, New, Changes)` classifies an equal version as `Supported`, a removed member as `Unsupported` (or `Fallback` when a fallback is supplied), and an additive change as `Supported`.
 * - `DeclarationPathOf(Module, Version)` maps to a portable version directory token; `CoverageComplete()` is true for the active version.
 *
 * ## Limits
 *
 * - Static cover and selection behavior only; the live Rest fact store binding (`Rest Inspect Fact` + Maintain Codegen WindDeclaration) is the token-queued follow-up.
 */

import { describe, expect, it } from "vitest";

import {
	CompareDeclarationVersions,
	CoverageComplete,
	DeclarationPathOf,
	DeclarationRowOf,
	DeclarationSetOf,
	DerivedDeclarationModules,
	ResolveDeclarationSet,
	SelectDeclarationSet,
	VersionToken,
} from "../Source/Types/Upstream/index.js";

describe("Wind derived upstream declaration shims", () => {
	it("covers every consumed upstream module", () => {
		expect([...DerivedDeclarationModules]).toEqual([
			"nls",

			"base/common/charCode",

			"base/common/marshallingIds",

			"base/common/path",

			"base/common/platform",

			"base/common/process",

			"base/common/uri",
		]);

		expect(CoverageComplete()).toBe(true);
	});

	it("selects the active generated set when no version is requested", () => {
		const Set = ResolveDeclarationSet("");

		expect(Set.Decision).toBe("Supported");

		expect(Set.Rows.length).toBe(DerivedDeclarationModules.length);

		expect(Set.Rows.every((Row) => Row.Version === Set.Version)).toBe(true);
	});

	it("refuses an unknown version without guessing a set", () => {
		const Set = SelectDeclarationSet("0.0.1-unknown");

		expect(Set.Decision).toBe("Unsupported");

		expect(Set.Rows).toEqual([]);
	});

	it("classifies equal, breaking and additive version changes", () => {
		expect(CompareDeclarationVersions("1.118.0", "1.118.0", [])).toBe(
			"Supported",
		);

		expect(
			CompareDeclarationVersions("1.117.0", "1.118.0", [
				{ Change: "Removed", Key: "base/common/glob" },
			]),
		).toBe("Unsupported");

		expect(
			CompareDeclarationVersions(
				"1.117.0",

				"1.118.0",

				[{ Change: "Removed", Key: "base/common/glob" }],

				true,
			),
		).toBe("Fallback");

		expect(
			CompareDeclarationVersions("1.117.0", "1.118.0", [
				{ Change: "Added", Key: "base/common/uri" },
			]),
		).toBe("Supported");
	});

	it("maps module rows and generated paths for the active version", () => {
		const Row = DeclarationRowOf("base/common/uri", "");

		expect(Row?.Module).toBe("base/common/uri");

		expect(DeclarationSetOf("")).toBeDefined();

		expect(VersionToken("1.118.0")).toBe("1.118.0");

		expect(DeclarationPathOf("base/common/uri", "1.118.0")).toBe(
			"Source/Types/Upstream/Generated/1.118.0/base/common/uri.d.ts",
		);
	});
});
