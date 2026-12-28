/**
 * # Wind/Source/FileSystem/Type/FileType.ts: re-export of upstream VS Code's `FileType` enum.
 *
 * @module FileSystem/Type/FileType
 *
 * ## Contract
 *
 * - Re-exports `FileType` from `@codeeditorland/rest`'s compiled
 *   `vs/platform/files/common/files.js` module; the values and bitmask
 *   semantics stay owned by VS Code.
 *
 * ## Limits
 *
 * - Adds no wrapper; the exported shape is the upstream enum object.
 */

import { FileType } from "@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/platform/files/common/files.js";

export default FileType;
