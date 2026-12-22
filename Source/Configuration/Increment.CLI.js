/**
 * # Wind/Source/Configuration/Increment.CLI.js: prints the canonical `__INCREMENT__` for shell builds
 *
 * @module Wind/Increment.CLI
 *
 * ## Contract
 *
 * - Prints `ResolveIncrement(process.env)` as one line for Worker/Wind
 *   `prepublishOnly.sh`; it owns no shape decision itself.
 *
 * ## Limits
 *
 * - Reads the current process environment only; it takes no arguments.
 */

import { ResolveIncrement } from "./Increment.js";

console.log(ResolveIncrement(process.env));
