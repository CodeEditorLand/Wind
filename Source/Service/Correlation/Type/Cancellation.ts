/** Where a caller's abandonment can come from. */

import type CancellationTokenLike from "./CancellationTokenLike.js";

type Type = {

	readonly Signal?: AbortSignal;

	readonly Token?: CancellationTokenLike;

	readonly TimeoutMs?: number;
};

export type { Type as default };
