/**
 * Idempotently install the tracker. No-ops (returning `false`) when the
 * flag is off, so production never allocates state, timers or stacks.
 * A caller-supplied logger is used when present, otherwise `console.warn`
 * when available; a missing logger simply silences warnings.
 */

import State from "../State.js";

import IsLeakTrackingEnabled from "./IsLeakTrackingEnabled.js";

import RegisterDisposable from "./RegisterDisposable.js";

import TrackDisposable from "./TrackDisposable.js";

import type WarnLogger from "../Type/WarnLogger.js";

export default (LoggerOverride?: WarnLogger | null): boolean => {

	if (!IsLeakTrackingEnabled()) return false;

	if (State.Installed) return true;

	try {
		if (typeof LoggerOverride === "function") {
			State.Logger = LoggerOverride;
		} else if (
			typeof console !== "undefined" &&
			typeof console.warn === "function"
		) {
			State.Logger = (Message: string): void => console.warn(Message);
		} else {
			State.Logger = null;
		}

		if (typeof WeakSet !== "function") return false;

		State.Tracked = new WeakSet<object>();

		State.Registered = new WeakSet<object>();

		State.Installed = true;

		// Publish the local seam so vendored workbench code can feed
		// disposables in without a new lifecycle or a second install point.
		try {
			if (typeof window !== "undefined") {
				(window as any).__WindDisposableLeakTracker = {
					Register: RegisterDisposable,

					Track: TrackDisposable,
				};
			}
		} catch {}

		return true;
	} catch {
		return false;
	}
};
