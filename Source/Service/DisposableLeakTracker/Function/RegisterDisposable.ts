/**
 * Register a disposable as disposed or parented so its deferred check is
 * suppressed. Mirrors upstream `markAsDisposed` / `setParent`.
 */

import State from "../State.js";

import IsLeakTrackingEnabled from "./IsLeakTrackingEnabled.js";

export default (Value: object): void => {

	if (!State.Installed || !IsLeakTrackingEnabled() || Value === null) return;

	try {
		if (typeof Value !== "object" && typeof Value !== "function") return;

		State.Registered?.add(Value);
	} catch {}
};
