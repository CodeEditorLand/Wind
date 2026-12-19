/**
 * # Wind/Source/Configuration/ESBuild/Constant/EnvironmentConstant.ts: process-environment flags that select ESBuild build modes.
 *
 * @module Configuration/ESBuild/Constant/EnvironmentConstant
 *
 * @category Constant
 *
 * ## Contract
 *
 * - `On` is `true` when `NODE_ENV` is `"development"` or `TAURI_ENV_DEBUG` is `"true"`.
 * - `Clean`, `Bundle` and `Compile` are `true` only when the same-named environment variable equals `"true"`.
 *
 * ## Limits
 *
 * - Each flag is evaluated once at module load; later environment changes are not observed.
 * - Unset variables and values other than the exact strings above evaluate to `false`.
 */

/** True in development mode (`NODE_ENV=development` or `TAURI_ENV_DEBUG=true`). */
export const On =
	process.env["NODE_ENV"] === "development" ||
	process.env["TAURI_ENV_DEBUG"] === "true";

/** True when the `Clean` environment variable is `"true"`. */
export const Clean = process.env["Clean"] === "true";

/** True when the `Bundle` environment variable is `"true"`. */
export const Bundle = process.env["Bundle"] === "true";

/** True when the `Compile` environment variable is `"true"`. */
export const Compile = process.env["Compile"] === "true";
