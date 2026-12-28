/** The decision produced by the SwallowMap for a given method */

import type RedirectTarget from "./RedirectTarget.js";

import type SwallowAction from "./SwallowAction.js";

export default interface Interface {

	/** Action chosen by the first matching rule. */
	action: SwallowAction;

	/** Target the event is routed to when the action swallows it. */
	redirectTo: RedirectTarget;
}
