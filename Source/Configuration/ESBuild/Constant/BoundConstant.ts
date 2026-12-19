/**
 * # Wind/Source/Configuration/ESBuild/Constant/BoundConstant.ts: deprecated alias re-exporting `node:path`'s `sep` and `posix`.
 *
 * @module Configuration/ESBuild/Constant/BoundConstant
 *
 * @deprecated Use `PathConstant` instead; kept for backward compatibility.
 *
 * ## Contract
 *
 * - Re-exports `sep` and `posix` from `node:path`, resolved through a top-level `await import`.
 *
 * ## Limits
 *
 * - Nothing else: `PathConstant` owns the current path constants.
 */

/** Platform path separator and POSIX path implementation from `node:path`. */
export const { sep, posix } = await import("node:path");
