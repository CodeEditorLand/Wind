/**
 * Decode a base64 wire buffer. Legacy number arrays are still accepted so a
 * mixed-version Mountain keeps working during rollout.
 */

import DecodeBase64 from "@codeeditorland/common/Target/Function/DecodeBase64.js";

export default (Value: unknown): Uint8Array | null => {

	if (Array.isArray(Value)) return new Uint8Array(Value as number[]);

	if (typeof Value === "string") {
		return DecodeBase64(Value) ?? null;
	}

	if (Value instanceof Uint8Array) return Value;

	return null;
};
