/**
 * # Wind/Source/Configuration/ESBuild/Constant/PathConstant.ts: path separator and POSIX path utilities from `node:path`.
 *
 * @module Configuration/ESBuild/Constant/PathConstant
 *
 * @category Constant
 *
 * ## Contract
 *
 * - Re-exports `sep` and `posix` from `node:path`, resolved through a top-level `await import`.
 *
 * ## Limits
 *
 * - Exports only those two bindings; no other path helpers.
 */

/** Platform path separator and POSIX path implementation from `node:path`. */
export const { sep, posix } = await import("node:path");
