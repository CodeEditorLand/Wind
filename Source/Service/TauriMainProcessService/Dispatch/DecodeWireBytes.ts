/**
 * Decode a base64 wire buffer. Legacy number arrays are still accepted so a
 * mixed-version Mountain keeps working during rollout.
 */

export default (Value: unknown): Uint8Array | null => {

	if (Array.isArray(Value)) return new Uint8Array(Value as number[]);

	if (typeof Value === "string") {
		return new Uint8Array(Buffer.from(Value, "base64"));
	}

	if (Value instanceof Uint8Array) return Value;

	return null;
};
