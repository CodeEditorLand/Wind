/** Merge injected tiers and `Tier*` keys from `Env` over the generated `Tier` defaults. */

import Tier from "../../../Utility/Tier.js";

export default (
	Env: Record<string, string | undefined>,
): Record<string, string> => {

	const Out: Record<string, string> = { ...Tier };

	// `globalThis.__LandTiers` is the runtime injection point used by tests and
	// host shells; accept both `IPC` and legacy `TierIPC` spellings.
	const Injected =
		(globalThis as { __LandTiers?: Record<string, unknown> }).__LandTiers ??
		{};

	for (const [Key, Value] of Object.entries(Injected)) {
		if (typeof Value !== "string" || Value.length === 0) continue;

		Out[Key.startsWith("Tier") && Key.length > 4 ? Key.slice(4) : Key] =
			Value;
	}

	for (const [Key, Value] of Object.entries(Env)) {
		if (
			Key.startsWith("Tier") &&
			Key.length > 4 &&
			typeof Value === "string" &&
			Value.length > 0
		) {
			Out[Key.slice(4)] = Value;
		}
	}

	return Out;
};
