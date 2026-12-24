/**
 * # Wind/Source/Types/Interface/ISandboxConfiguration.ts: sandbox configuration payload and its workspace descriptor.
 *
 * @module Types/Interface/ISandboxConfiguration
 *
 * @see {@link Types/Interface/ProcessEnvironment} Related environment interface
 * @category Interface
 *
 * ## Contract
 *
 * - `ISandboxConfiguration` carries optional `readonly`, `userEnv`, `zoomLevel` and `workspace` fields plus any additional host-specific key.
 * - `Workspace` names the opened folder by `id`, `uri` and `name`.
 *
 * ## Limits
 *
 * - Interface only; no field is guaranteed to be present by the type.
 */

export type { default as Workspace } from "./ISandboxConfiguration/Workspace.js";

export type { default as ISandboxConfiguration } from "./ISandboxConfiguration/ISandboxConfiguration.js";
