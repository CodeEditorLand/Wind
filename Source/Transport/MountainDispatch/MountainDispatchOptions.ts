/** Where a caller's abandonment can come from. */

import type { CancellationTokenLike } from "../../Service/Correlation.js";

export default interface Interface {

	readonly Signal?: AbortSignal;

	readonly Token?: CancellationTokenLike;

	readonly TimeoutMs?: number;
}
