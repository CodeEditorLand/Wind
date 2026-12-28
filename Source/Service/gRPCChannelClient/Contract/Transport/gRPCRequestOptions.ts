/** Options for one transport request. */

import type { Clock } from "@codeeditorland/common/Target/Function/Clock.js";

export default interface Interface {

	readonly Signal?: AbortSignal;

	readonly TimeoutMs?: number;

	/** Clock that schedules the request timeout; defaults to `SystemClock`. */
	readonly Clock?: Clock;
}
