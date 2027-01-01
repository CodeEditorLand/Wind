/**
 * # Wind/Source/Types/Upstream/UpstreamDeclarationRow.ts: the derived upstream declaration row and set shapes.
 *
 * @module Types/Upstream/UpstreamDeclarationRow
 *
 * ## Contract
 *
 * - `UpstreamDeclarationRow` is one upstream VS Code module declaration shim derived from upstream facts: the module path under `vs/`, the declaration kind (`module`, `enum`, `interface`, `type`), the content digest and the VS Code version it was derived from.
 * - `UpstreamDeclarationSet` is the version-keyed set returned for one selected version: the requested version, the upstream `src` tree digest, the compatibility decision and the rows.
 * - Rows come from Rest's `Store::Upstream` facts (`VSCodeDTS`, `VSCodeDTSSurface`) reflected by the version-keyed `FactSnapshot`; no row is hand-authored.
 *
 * ## Limits
 *
 * - Data shape only; selection and compatibility live in `ResolveDeclaration.ts`.
 */

/** One derived upstream declaration shim row. */
export interface UpstreamDeclarationRow {
	/** Repo-relative module path under `vs/`; the declaration file is `<Module>.d.ts`. */
	readonly Module: string;

	/** Declaration kind (`module`, `enum`, `interface`, `type`). */
	readonly Kind: string;

	/** SHA-256 of the declaration text; empty while the row is a surface fact without content. */
	readonly Digest: string;

	/** Upstream VS Code version the declaration was derived from. */
	readonly Version: string;
}

/** Compatibility decision for a requested version that differs from the active version. */
export type UpstreamCompatibilityDecision =
	"Supported" | "Fallback" | "Unsupported";

/** The version-keyed declaration set selected for one version. */
export interface UpstreamDeclarationSet {
	/** Requested upstream version; empty selects the active snapshot version. */
	readonly Version: string;

	/** SHA-256 tree digest of the upstream `src` at snapshot time, when known. */
	readonly UpstreamDigest: string;

	/** Module rows in deterministic module-path order. */
	readonly Rows: readonly UpstreamDeclarationRow[];

	/** Compatibility decision for the selected version. */
	readonly Decision: UpstreamCompatibilityDecision;
}
