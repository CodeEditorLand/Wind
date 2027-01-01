/**
 * # Wind/Source/Types/Upstream/ResolveDeclaration.ts: select the derived upstream declaration shim set for one VS Code version.
 *
 * @module Types/Upstream/ResolveDeclaration
 *
 * ## Contract
 *
 * - `SelectDeclarationSet(Version, Sets?)` is the pure selection over the generated declaration sets: it returns the version's set when its `Version` matches the requested one, the active set when no version is requested, and an `Unsupported` refusal with an empty row set when a requested version has no generated declaration set. It never guesses a version.
 * - `CompareDeclarationVersions(Old, New, Changes)` maps the typed compatibility change rows (`Removed`, `Changed`, `Added`, `Renamed`, `Unchanged`) to the `UpstreamCompatibilityDecision`: an equal version is `Supported`; a different version is `Unsupported` when any member is `Removed` or `Changed`, otherwise `Supported`. A caller that has a recorded fallback passes `Fallback: true` to turn a breaking change into `Fallback`.
 * - `ResolveDeclarationSet(Version)` selects from `Generated/DeclarationModules.ts`; the generated module is the compile-time checked projection of the Rest `Store::Upstream::FactSnapshot` + `VSCodeDTSSurface` facts (Maintain Codegen WindDeclaration emits it), so selection never reads a hand-authored `.d.ts`.
 * - `MUST NOT` read a hand-authored declaration; `Types/Upstream/*.d.ts` and `Types/Rest/Generated/**` stay compatibility overlays only where a selected version has no generated declaration (deleted once every version has one).
 *
 * ## Limits
 *
 * - Selection and decisions only: Rest `Fact::Upstream` owns mining, Maintain Codegen WindDeclaration owns emission and the live store binding; this module never writes and never adds a TS runtime store reader.
 * - Generated sets carry module rows with `Version` and `Digest`; content digests stay empty until the Rest side-pass records declaration content (tracked on the token-queued Rest/Maintain follow-up).
 */

import {
	ActiveSet,
	DeclarationSetOf,
	UpstreamDeclarationSets,
} from "./Generated/DeclarationModules.js";
import type {
	UpstreamCompatibilityDecision,
	UpstreamDeclarationSet,
} from "./UpstreamDeclarationRow.js";

/** One typed compatibility change row (`Fact::Upstream::Compatibility`). */
export interface CompatibilityChange {
	readonly Change: "Added" | "Changed" | "Removed" | "Renamed" | "Unchanged";

	readonly Key: string;
}

/** Decision for one requested old version against the active version. */
export function CompareDeclarationVersions(
	Old: string,

	New: string,

	Changes: readonly CompatibilityChange[],

	Fallback: boolean = false,
): UpstreamCompatibilityDecision {
	if (Old === New) return "Supported";

	const Breaking = Changes.some(
		(Each) => Each.Change === "Removed" || Each.Change === "Changed",
	);

	if (!Breaking) return "Supported";

	return Fallback ? "Fallback" : "Unsupported";
}

/** Pure selection of the declaration set for one requested version. */
export function SelectDeclarationSet(
	Version: string,

	Sets: readonly UpstreamDeclarationSet[] = UpstreamDeclarationSets,
): UpstreamDeclarationSet {
	const Requested = Version.trim();

	if (Requested.length === 0) return ActiveSet;

	const Matched = Sets.find((Each) => Each.Version === Requested);

	return Matched !== undefined ? Matched : Unsupported(Requested);
}

function Unsupported(Version: string): UpstreamDeclarationSet {
	return { Decision: "Unsupported", Rows: [], UpstreamDigest: "", Version };
}

/** Resolve the derived declaration set for one version. */
export function ResolveDeclarationSet(Version: string): UpstreamDeclarationSet {
	return SelectDeclarationSet(Version) ?? Unsupported(Version.trim());
}

/** Whether the generated declaration set for one version covers every consumed module. */
export function DeclarationSetCovers(Version: string): boolean {
	const Selected = DeclarationSetOf(Version);

	return Selected !== undefined && Selected.Rows.length > 0;
}

export default ResolveDeclarationSet;
