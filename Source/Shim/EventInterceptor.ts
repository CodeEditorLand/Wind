/**
 * # Wind/Source/Shim/EventInterceptor.ts: redirects swallowed DOM event listeners to Land's RedirectBus
 *
 * @module Wind/Shim/EventInterceptor
 *
 * ## Contract
 *
 * - `installEventInterceptor()`: when `Gate.IsEnabled`, first registers the Mountain-forwarding RedirectBus handlers from `Shim/ServiceRedirects.ts`; when the build-time `Gate.IsOwn` (`TierShim` `"Own"` or `"Preempt"`), replaces `EventTarget.prototype.addEventListener` so listeners for types matched by `SwallowMap.shouldSwallow` are registered on `RedirectBus` with the event type as pattern and are not attached to the DOM; every other type passes through to the original `addEventListener`.
 * - `MUST` be called before any Wind UI component registers listeners; only call order enforces this.
 * - `MUST NOT` patch `addEventListener` for `None`, `Proxy` or `Replace`: `None` returns before any registration, and `Proxy`/`Replace` only register the service redirects.
 * - A `null` listener is never registered on the bus, and the event is still swallowed.
 * - Bus handlers receive the event as `params[0]`; function listeners are called directly, object listeners through `handleEvent`.
 *
 * ## Limits
 *
 * - Only `addEventListener` is intercepted; `on*` properties, `removeEventListener` and events dispatched straight on the target are not redirected.
 * - A listener redirected to the bus is never removed by `removeEventListener`.
 * - No uninstall: the prototype patch lasts for the page lifetime.
 */

import { IsEnabled, IsOwn } from "./Gate.js";

import { RedirectBus } from "./RedirectBus.js";

import RegisterServiceRedirects from "./ServiceRedirects.js";

import { SwallowMap } from "./SwallowMap.js";

/** Registers the Mountain-forwarding service redirects when enabled and installs the DOM `EventTarget.addEventListener` interceptor for `Own` and `Preempt`. */
export default function installEventInterceptor(): void {

	// Answer the swallowed workbench IPC families that have a Mountain
	// handler before deciding whether DOM event interception is active.
	if (!IsEnabled) {
		return;
	}

	RegisterServiceRedirects();

	// Only activate for Own and Preempt levels (build-time Gate)
	if (!IsOwn) {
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
