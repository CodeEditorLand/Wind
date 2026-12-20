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
 * - `RegisterServiceWorker(Route?, ScriptUrl?)` registers `ScriptUrl` with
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

import type { Route } from "../Configuration/Route.js";
import { RendererPlan, WindRoute } from "../Configuration/Route.js";

declare const __INCREMENT__: string;

/** Build increment from the `__INCREMENT__` define, or `"Unversioned"`. */
export function BuildIncrement(): string {
	if (typeof __INCREMENT__ === "string" && __INCREMENT__.length > 0) {
		return __INCREMENT__;
	}

	return "Unversioned";
}

/** Service-worker cache name named by the build increment. */
export function CacheName(_Route: Route = WindRoute): string {
	const Increment = BuildIncrement().replace(/[^A-Za-z0-9._-]/g, "-");

	return `land-workbench-${Increment}`;
}

/** Whether the route is the offline/PWA route (`RendererPlan(Route).Offline`). */
export function IsOffline(Route: Route = WindRoute): boolean {
	return RendererPlan(Route).Offline;
}

/** Minimal `navigator.serviceWorker` shape the registration needs. */
interface ServiceWorkerContainerLike {
	register(
		ScriptUrl: string,
		Options?: { scope?: string },
	): Promise<unknown>;
}

/**
 * Register the offline service worker when the route is offline and the host
 * exposes `navigator.serviceWorker.register`; returns the registration or
 * `null`.
 */
export async function RegisterServiceWorker(
	Route: Route = WindRoute,
	ScriptUrl = "/sw.js",
): Promise<unknown | null> {
	if (!IsOffline(Route)) return null;

	const Container = (globalThis as { navigator?: { serviceWorker?: unknown } })
		.navigator?.serviceWorker as ServiceWorkerContainerLike | undefined;

	if (Container === undefined || typeof Container.register !== "function") {
		return null;
	}

	return Container.register(ScriptUrl, { scope: "/" });
}
