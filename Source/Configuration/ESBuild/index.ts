/**
 * # Wind/Source/Configuration/ESBuild/index.ts: main barrel for ESBuild configuration constants and config objects.
 *
 * @module Configuration/ESBuild
 *
 * ## Contract
 *
 * - Re-exports all `EnvironmentConstant` bindings, `sep`/`posix` from `PathConstant`, and the `BaseConfig`, `TargetConfig` and `CompileConfig` default exports.
 *
 * ## Limits
 *
 * - Barrel only; it defines no options of its own.
 */

// Environment constants
export * from "./Constant/EnvironmentConstant.js";

export { sep, posix } from "./Constant/PathConstant.js";

// Configuration objects
export { default as BaseConfig } from "./Config/BaseConfig.js";

export { default as TargetConfig } from "./Config/TargetConfig.js";

export { default as CompileConfig } from "./Config/CompileConfig.js";
