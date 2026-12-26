/**
 * Record the allocation of a disposable and defer a leak check.
 * Returns the same value unchanged (tracking is transparent).
 */

import State from "../State.js";

import CaptureStack from "./CaptureStack.js";

import IsLeakTrackingEnabled from "./IsLeakTrackingEnabled.js";

import ReportDelay from "../Value/ReportDelay.js";

import Warn from "./Warn.js";

export default <T extends object>(Value: T): T => {

	if (!State.Installed || !IsLeakTrackingEnabled() || Value === null)

		return Value;

	try {
		if (typeof Value !== "object" && typeof Value !== "function") {
			return Value;
		}

		if (!State.Tracked || State.Tracked.has(Value)) return Value;

		const Stack = CaptureStack();

		if (Stack === null) return Value;

		if (typeof setTimeout !== "function") return Value;

		State.Tracked.add(Value);

		setTimeout(() => {
			try {
				if (State.Registered && State.Registered.has(Value)) return;

				Warn(
					`[DisposableLeakTracker] Potentially leaked disposable (${
						(Value as { constructor?: { name?: string } })
							.constructor?.name ?? "Object"
					}) allocated at:\n${Stack}`,
				);
			} catch {}
		}, ReportDelay);
	} catch {}

	return Value;
};
