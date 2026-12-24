/** Settled result of the request/abandonment race. */

type Type <T> = { Ok: true; Value: T } | { Ok: false; Error: unknown };
export type { Type as default };
