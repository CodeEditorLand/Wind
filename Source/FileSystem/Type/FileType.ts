/**
 * # Wind/Source/FileSystem/Type/FileType.ts: local declaration of the VS Code `FileType` enum values.
 *
 * @module FileSystem/Type/FileType
 *
 * ## Contract
 *
 * - Declares `FileType` with the VS Code numeric values: `Unknown = 0`, `File = 1`, `Directory = 2`, `SymbolicLink = 64`.
 *
 * ## Limits
 *
 * - Does not add bitmask helpers or behaviour; it mirrors the dependency's numeric values only.
 *
 * Because: the re-exported JS module ships without type declarations.
 */

enum Enum {

	/** Entry kind is unknown. */
	Unknown = 0,

	/** Regular file. */
	File = 1,

	/** Directory. */
	Directory = 2,

	/** Symbolic link. */
	SymbolicLink = 64,
}

export default Enum;
