/**
 * # Wind/Source/Shim/Type.ts: shared types for the Land Shim decision engine and redirect bus.
 *
 * @module Wind/Shim/Type
 *
 * ## Contract
 *
 * - `ShimLevel` enumerates the five build-time activation levels: `None`, `Proxy`, `Replace`, `Own`, `Preempt`.
 * - `SwallowAction`, `RedirectTarget`, `SwallowRule`, `SwallowDecision`, `RedirectHandler`, `FlowDirection` and `ShimEvent` describe what the shim does with an intercepted IPC method.
 *
 * ## Limits
 *
 * - Declaration-only module; it defines no matching or routing logic.
 */

/** Shim activation level - read from TierShim env var at build time */
export type ShimLevel = "None" | "Proxy" | "Replace" | "Own" | "Preempt";

/** What to do with an intercepted event */
export type SwallowAction = "SWALLOW" | "PASSTHROUGH" | "MIXED" | "DISCARD";

/** Where to route a swallowed event */
export type RedirectTarget = "Wind" | "Cocoon" | "Mountain" | "Sky" | "None";

/** A single rule in the SwallowMap */
export interface SwallowRule {

	/** Regex or prefix pattern to match against method names */
	pattern: string;

	/** What to do when this pattern matches */
	action: SwallowAction;

	/** Where to redirect swallowed events */
	redirectTo: RedirectTarget;

	/** Optional runtime condition - if present, must return true to swallow */
	condition?: (method: string, params: unknown[]) => boolean;
}

/** The decision produced by the SwallowMap for a given method */
export interface SwallowDecision {

	/** Action chosen by the first matching rule. */
	action: SwallowAction;

	/** Target the event is routed to when the action swallows it. */
	redirectTo: RedirectTarget;
}

/** A handler registered on the RedirectBus */
export interface RedirectHandler {

	/** The pattern this handler accepts */
	pattern: string;

	/** Handle the swallowed event and return a result */
	handle: (method: string, params: unknown[]) => Promise<unknown>;
}

/** Direction of data flow relative to the shim */
export type FlowDirection = "Inbound" | "Outbound";

/** An event passing through the shim */
export interface ShimEvent {

	/** Original method name (e.g., "statusbar:set") */
	method: string;

	/** Parameters array */
	params: unknown[];

	/** Direction: inbound (from Wind to Mountain) or outbound (from Mountain to Wind) */
	direction: FlowDirection;

	/** Timestamp when intercepted */
	timestamp: number;
}
