// @ts-nocheck
/**
 * # Wind/Source/Shim/EventInterceptor.ts: redirects swallowed DOM event listeners to Land's RedirectBus
 *
 * @module Wind/Shim/EventInterceptor
 *
 * ## Contract
 *
 * - `installEventInterceptor()`: when `TierShim` is `"Own"` or `"Preempt"`, replaces `EventTarget.prototype.addEventListener` so listeners for types matched by `SwallowMap.shouldSwallow` are registered on `RedirectBus` with the event type as pattern and are not attached to the DOM; every other type passes through to the original `addEventListener`.
 * - `MUST` be called before any Wind UI component registers listeners; only call order enforces this.
 * - `MUST NOT` patch anything for `None`, `Proxy` or `Replace`: those levels return immediately.
 * - A `null` listener is never registered on the bus, and the event is still swallowed.
 * - Bus handlers receive the event as `params[0]`; function listeners are called directly, object listeners through `handleEvent`.
 *
 * ## Limits
 *
 * - Only `addEventListener` is intercepted; `on*` properties, `removeEventListener` and events dispatched straight on the target are not redirected.
 * - A listener redirected to the bus is never removed by `removeEventListener`.
 * - No uninstall: the prototype patch lasts for the page lifetime.
 */

import { RedirectBus } from "./RedirectBus.js";
import { SwallowMap } from "./SwallowMap.js";
import type { ShimLevel } from "./Type.js";

/** Build-time define carrying the TierShim level; esbuild substitutes it, and it may be absent in dev. */
declare const __LandTier_Shim__: string;

/** Resolved TierShim level; prefers the `__LandTier_Shim__` define, falls back to `process.env.TierShim`, then `"None"`. */
const TierShim: ShimLevel = ((typeof __LandTier_Shim__ === "string" &&
__LandTier_Shim__.length > 0
	? __LandTier_Shim__
	: process.env["TierShim"]) || "None") as ShimLevel;

/** Installs the DOM `EventTarget.addEventListener` interceptor for `Own` and `Preempt`; a no-op at other levels. */
export default function installEventInterceptor(): void {
	// Only activate for Own and Preempt levels
	if (TierShim !== "Own" && TierShim !== "Preempt") {
		return;
	}

	const originalAddEventListener = EventTarget.prototype.addEventListener;

	EventTarget.prototype.addEventListener = function landAddEventListener(
		type: string,

		listener: EventListenerOrEventListenerObject | null,

		options?: boolean | AddEventListenerOptions,
	): void {
		// Check if this event type should be swallowed by Land
		if (SwallowMap.shouldSwallow(type)) {
			// Register the listener on the RedirectBus with the event
			// type as the pattern. When the event fires through the bus,
			// the listener receives the event as the first parameter.
			if (listener !== null) {
				RedirectBus.register({
					handle: async (
						_method: string,

						params: unknown[],
					): Promise<unknown> => {
						// Invoke the listener with the event object
						// (first element of params, if available)
						const event = params?.[0];

						if (typeof listener === "function") {
							listener(event as Event);
						} else if (
							listener !== null &&
							typeof (listener as EventListenerObject)
								.handleEvent === "function"
						) {
							(listener as EventListenerObject).handleEvent(
								event as Event,
							);
						}

						return undefined;
					},
					pattern: type,
				});
			}

			// Do NOT attach to DOM — Land owns this event type
			return;
		}

		// Passthrough: attach to DOM normally
		return originalAddEventListener.call(
			this,

			type,

			listener,

			options,
		);
	};
}
