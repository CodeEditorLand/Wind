/**
 * # Wind/Source/Configuration/ESBuild/Wind.ts: ESBuild configuration entry point re-exporting environment flags and build configs.
 *
 * @module Configuration/ESBuild/Wind
 *
 * ## Contract
 *
 * - Re-exports all `EnvironmentConstant` bindings, `sep`/`posix` from `BoundConstant`, and the `BaseConfig`, `TargetConfig` and `CompileConfig` default exports.
 *
 * ## Limits
 *
 * - Barrel only; it defines no options of its own.
 */

import BaseConfig from "./Config/BaseConfig.js";
import CompileConfig from "./Config/CompileConfig.js";
import TargetConfig from "./Config/TargetConfig.js";

export * from "./Constant/EnvironmentConstant.js";

export { sep, posix } from "./Constant/BoundConstant.js";

export { BaseConfig, TargetConfig, CompileConfig };
