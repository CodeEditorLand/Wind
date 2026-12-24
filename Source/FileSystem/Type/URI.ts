/**
 * # Wind/Source/FileSystem/Type/URI.ts: re-export of the VS Code `URI` class from `@codeeditorland/rest`.
 *
 * @module FileSystem/Type/URI
 *
 * ## Contract
 *
 * - Re-exports the `URI` class from `@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/base/common/uri.js`.
 *
 * ## Limits
 *
 * - Adds no wrapper; the exported shape is whatever the dependency ships.
 *
 * Because: the previous hand-written URI had `fsPath` as a method and lacked `with()`, `toJSON()` and `revive()`.
 */

import { URI } from "@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/base/common/uri.js";

export default URI;
