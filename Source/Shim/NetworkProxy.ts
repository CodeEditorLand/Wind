/**
 * # Wind/Source/Shim/NetworkProxy.ts: retired network shim (no-op).
 *
 * @module Wind/Shim/NetworkProxy
 *
 * ## Contract
 *
 * - `installNetworkProxy()` is a no-op: it returns immediately and patches no global (`fetch`, `XMLHttpRequest`).
 * - Microsoft telemetry endpoints are blocked at build time by Rest's `Rewrite/Telemetry.rs`, which rewrites the 1DS endpoint literals (`mobile.events.data.microsoft.com`) in the compiled tree to `https://telemetry.invalid/...` (marker `LAND_TELEMETRY_ENDPOINT_BLOCKED`); Wind keeps no runtime blocklist.
 * - `vscode-file://` fetches are served by Rest's `Rewrite/Polyfill/FileProtocol.ts` (`file:read`), prepended to both workbench entries by `Rewrite/Payload.rs` (`PolyfillFileProtocol`, marker `__FILE_PROTOCOL_SHIM_INSTALLED__`); Wind keeps no duplicate handler.
 *
 * ## Limits
 *
 * - Holds no state, reads no configuration and imports nothing; the former telemetry host list and `appRoot` lookup (`mountain_get_workbench_configuration`) were removed with the handlers.
 *
 * Because: both runtime jobs this shim patched are now owned by Rest (the telemetry endpoint codemod and the file-protocol polyfill); the module remains a no-op so the Wind shim surface stays importable.
 */

/** Retired shim: kept as a no-op; Rest owns telemetry blocking and `vscode-file://`. */
export default function installNetworkProxy(): void {}
