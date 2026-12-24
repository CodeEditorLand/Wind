/** Coerce a memory counter to a finite number, defaulting to zero. */

export default (Value: unknown): number =>
	typeof Value === "number" && Number.isFinite(Value) ? Value : 0;
