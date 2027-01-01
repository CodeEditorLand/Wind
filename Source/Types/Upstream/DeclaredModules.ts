/**
 * # Wind/Source/Types/Upstream/DeclaredModules.ts: the closed upstream module set and version-token helpers shared by the solver and the generated projection.
 *
 * @module Types/Upstream/DeclaredModules
 *
 * ## Contract
 *
 * - `DerivedDeclarationModules` is the closed set of upstream VS Code modules Wind's declaration boundary consumes: `nls` and `base/common/{charCode,marshallingIds,path,platform,process,uri}`. Every entry is an upstream module path under `vs/`, never a hand-authored file.
 * - `VersionToken(Version)` reduces a free-text version to a portable directory token; `DeclarationPathOf(Module, Version)` names the generated declaration path `Source/Types/Upstream/Generated/<token>/<Module>.d.ts`.
 * - Leaf module: the solver (`ResolveDeclaration.ts`) and the generated projection (`Generated/DeclarationModules.ts`) both import these constants so the graph stays acyclic.
 *
 * ## Limits
 *
 * - Constants and pure string helpers only; no fact reads, no writes.
 */

/** The closed set of upstream VS Code modules Wind's declaration boundary consumes. */
export const DerivedDeclarationModules: readonly string[] = [
	"nls",

	"base/common/charCode",

	"base/common/marshallingIds",

	"base/common/path",

	"base/common/platform",

	"base/common/process",

	"base/common/uri",
];

/** Stable version directory token used under `Source/Types/Upstream/Generated`. */
export const VersionToken = (Version: string): string => {
	const Trimmed = Version.trim();

	if (Trimmed.length === 0) return "active";

	return Trimmed.replace(/[^A-Za-z0-9._-]/g, "_");
};

/** Generated declaration path for one module at one upstream version. */
export const DeclarationPathOf = (Module: string, Version: string): string =>
	`Source/Types/Upstream/Generated/${VersionToken(Version)}/${Module}.d.ts`;
