/** An event passing through the shim */

import type FlowDirection from "./FlowDirection.js";

export default interface Interface {
	/** Original method name (e.g., "statusbar:set") */
	method: string;

	/** Parameters array */
	params: unknown[];

	/** Direction: inbound (from Wind to Mountain) or outbound (from Mountain to Wind) */
	direction: FlowDirection;

	/** Timestamp when intercepted */
	timestamp: number;
}

