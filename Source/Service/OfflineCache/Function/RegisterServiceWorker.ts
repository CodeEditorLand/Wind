/**
 * Register the offline service worker when the route is offline and the host
 * exposes `navigator.serviceWorker.register`; returns the registration or
 * `null`.
 */

import IsOffline from "./IsOffline.js";

import type ServiceWorkerContainerLike from "../Type/ServiceWorkerContainerLike.js";

import type { Route } from "../../../Configuration/Route.js";

import { WindRoute } from "../../../Configuration/Route.js";

export default async (
	Route: Route = WindRoute,

	ScriptURL = "/sw.js",
): Promise<unknown | null> => {

	if (!IsOffline(Route)) return null;

	const Container = (
		globalThis as { navigator?: { serviceWorker?: unknown } }
	).navigator?.serviceWorker as ServiceWorkerContainerLike | undefined;

	if (Container === undefined || typeof Container.register !== "function") {
		return null;
	}

	return Container.register(ScriptURL, { scope: "/" });
};
