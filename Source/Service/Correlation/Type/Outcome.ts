/** Settled result of the request/abandonment race. */

type TypeOutcomeType<T> =
	{ Ok: true; Value: T } | { Ok: false; Error: unknown };

export type { TypeOutcomeType as default };
