/** A single rule in the SwallowMap */

import type RedirectTarget from "./RedirectTarget.js";

import type SwallowAction from "./SwallowAction.js";

export default interface Interface {

	/** Regex or prefix pattern to match against method names */
	pattern: string;

	/** What to do when this pattern matches */
	action: SwallowAction;

	/** Where to redirect swallowed events */
	redirectTo: RedirectTarget;

	/** Optional runtime condition - if present, must return true to swallow */
	condition?: (method: string, params: unknown[]) => boolean;
}
