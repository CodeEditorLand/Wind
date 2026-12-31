/** Where a caller's abandonment can come from. */

import type { Clock } from "@codeeditorland/common/Target/Function/Clock.js";

import type CancellationTokenLike from "./CancellationTokenLike.js";

type TypeCancellationType = {
	readonly Signal?: AbortSignal;

	readonly Token?: CancellationTokenLike;

	readonly TimeoutMs?: number;

	/** Clock that schedules the request timeout; defaults to `SystemClock`. */
	readonly Clock?: Clock;
};

export type { TypeCancellationType as default };
