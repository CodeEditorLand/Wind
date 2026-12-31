/**
 * Authored declarations for the upstream `vs/base/common/glob.js` runtime
 * module consumed by Wind. Rest compiles the upstream JavaScript without
 * emitting declarations, so Wind declares only the parse/match surface it uses.
 *
 * Provenance: minimal declaration shim mirroring the pinned upstream source
 * (`Dependency/Microsoft/Dependency/Editor/src/vs/base/common/glob.ts`).
 * Version-agnostic derivation from upstream facts is tracked by the task-50
 * follow-up.
 */

export interface IGlobOptions {
	trimForExclusions?: boolean;

	ignoreCase?: boolean;
}

export type ParsedPattern = (path: string, basename?: string) => boolean;

export declare function parse(
	pattern: string,

	options?: IGlobOptions,
): ParsedPattern;

export declare function match(
	pattern: string,

	path: string,

	options?: IGlobOptions,
): boolean;
