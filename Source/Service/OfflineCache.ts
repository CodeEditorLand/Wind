/**
 * # Wind/Source/Service/OfflineCache.ts: offline/PWA service-worker cache naming and registration.
 *
 * @module Service/OfflineCache
 *
 * ## Contract
 *
 * - `BuildIncrement()` returns the build-time `__INCREMENT__` define value
 *   (`DEVELOPMENT-<n>` / `PRODUCTION-<n>` from `ResolveDefines` in
 *   `Configuration/Defines.ts`) or `"Unversioned"` when the define is absent.
 * - `CacheName(Route?)` returns the service-worker cache name
 *   `land-workbench-<increment>` (non-alphanumeric characters other than
 *   `.`, `_`, `-` replaced with `-`), so a new build id names a new cache
 *   (R40 offline/PWA route).
 * - `IsOffline(Route?)` is `RendererPlan(Route).Offline` (true for the R40
 *   offline/PWA route and the `Offline` preset).
 * - `RegisterServiceWorker(Route?, ScriptURL?)` registers `ScriptURL` with
 *   scope `/` when the route is offline and `navigator.serviceWorker.register`
 *   exists; returns the registration, or `null` when the route is not offline
 *   or the host exposes no service worker (never throws).
 * - `MUST` derive the cache name from `__INCREMENT__` only; no hand-written
 *   version string.
 *
 * ## Limits
 *
 * - Does not write a service-worker script or a cache manifest; Sky/Mountain
 *   ship `sw.js`, Wind names the cache and registers it.
 * - Does not unregister old caches; the page's service worker owns cleanup.
 */

export * from "./OfflineCache/Function.js";
