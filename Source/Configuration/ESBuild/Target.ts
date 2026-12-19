/**
 * # Wind/Source/Configuration/ESBuild/Target.ts: target-build ESBuild configuration barrel.
 *
 * @module Configuration/ESBuild/Target
 *
 * ## Contract
 *
 * - Re-exports the `Environment` namespace, the `BaseConfig`, `TargetConfig` and `CompileConfig` default exports, and `sep`/`posix` from `BoundConstant`.
 *
 * ## Limits
 *
 * - Barrel only; the options live in the re-exported modules.
 */

import * as Environment from "./Constant/EnvironmentConstant.js";

export { Environment };

export { default as BaseConfig } from "./Config/BaseConfig.js";

export { default as TargetConfig } from "./Config/TargetConfig.js";

export { default as CompileConfig } from "./Config/CompileConfig.js";

export { sep, posix } from "./Constant/BoundConstant.js";
