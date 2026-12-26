/** Options for one `Call`. */

import type { Cancellation } from "../../../Correlation.js";

export default interface Interface extends Cancellation {

	/** Keep a caller-minted correlation id instead of minting a fresh one. */
	readonly CorrelationID?: string;
}
