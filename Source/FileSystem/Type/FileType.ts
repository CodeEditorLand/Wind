/**
 * @module FileSystem/Type/FileType
 * @description
 * The VS Code FileType enum values (Unknown=0, File=1, Directory=2,
 * SymbolicLink=64), declared locally because the re-exported JS module
 * ships without type declarations.
 */

export enum FileType {

	Unknown = 0,

	File = 1,

	Directory = 2,

	SymbolicLink = 64,
}
