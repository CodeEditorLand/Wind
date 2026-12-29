/** Parsed fields of Mountain's structured `IPC coverage unavailable` error string. */

export default interface Interface {
	/** The IPC method that reached the coverage fallback. */
	readonly Method: string;

	/** The final routing decision (`Native`, `Delegate`, `Unavailable`, ...). */
	readonly Route: string;

	/** The route that was requested before any fallback. */
	readonly Requested: string;

	/** Whether the classification fell back from the requested route. */
	readonly FellBack: boolean;

	/** Static reason label for the routing decision. */
	readonly Reason: string;

	/** Classification confidence label. */
	readonly Confidence: string;

	/** `known:<Channel>` or `unknown`. */
	readonly Channel: string;

	/** EffectClaims domain or `unclaimed`. */
	readonly Claim: string;

	/** `<shape>:<reason>` for a generated gap, or `none`. */
	readonly GeneratedGap: string;

	/** Priority lane label, or `none`. */
	readonly Priority: string;

	/** Numeric coverage flag bits. */
	readonly Flags: number;

	/** Cumulative gap-ring total at the time of the error. */
	readonly GapTotal: number;
}
