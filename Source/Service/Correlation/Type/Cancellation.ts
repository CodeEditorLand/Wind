/** Where a caller's abandonment can come from. */

import type CancellationTokenLike from "./CancellationTokenLike.js";

import type { Clock } from "@codeeditorland/common/Target/Function/Clock.js";

type Type = {

	readonly Signal?: AbortSignal;

	readonly Token?: CancellationTokenLike;

	readonly TimeoutMs?: number;

	/** Clock that schedules the request timeout; defaults to `SystemClock`. */
	readonly Clock?: Clock;
};

export type { Type as default };
