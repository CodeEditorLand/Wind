/**
 * # Wind/Source/Types/Upstream/index.ts: barrel for the derived upstream declaration shim modules.
 *
 * @module Types/Upstream
 *
 * ## Contract
 *
 * - Re-exports `DerivedDeclarationModules`, `VersionToken` and `DeclarationPathOf` from `DeclaredModules.ts`, the selection and compatibility functions from `ResolveDeclaration.ts`, and the row/set types from `UpstreamDeclarationRow.ts`.
 * - Re-exports the generated version-keyed set accessors from `Generated/DeclarationModules.ts`.
 *
 * ## Limits
 *
 * - Barrel only; definitions live in the leaf modules.
 */

export {
	DeclarationPathOf,
	DerivedDeclarationModules,
	VersionToken,
} from "./DeclaredModules.js";

export {
	CompareDeclarationVersions,
	DeclarationSetCovers,
	ResolveDeclarationSet,
	SelectDeclarationSet,
} from "./ResolveDeclaration.js";

export type {
	UpstreamCompatibilityDecision,
	UpstreamDeclarationRow,
	UpstreamDeclarationSet,
} from "./UpstreamDeclarationRow.js";

export {
	ActiveRows,
	ActiveSet,
	ActiveVersion,
	CoverageComplete,
	DeclarationRowOf,
	DeclarationSetOf,
	UpstreamDeclarationRows,
	UpstreamDeclarationSets,
} from "./Generated/DeclarationModules.js";
