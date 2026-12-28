/**
 * Authored declarations for the upstream `vs/base/common/glob.js` runtime
 * module consumed by Wind. Rest compiles the upstream JavaScript without
 * emitting declarations, so Wind declares only the parse/match surface it uses.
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
