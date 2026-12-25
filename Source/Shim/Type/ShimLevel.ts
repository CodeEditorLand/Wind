/** Shim activation level - read from TierShim env var at build time */

type Type = "None" | "Proxy" | "Replace" | "Own" | "Preempt";

export type { Type as default };
