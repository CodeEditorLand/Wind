/** Shim activation level - read from TierShim env var at build time */

type TypeShimLevel = "None" | "Proxy" | "Replace" | "Own" | "Preempt";

export type { TypeShimLevel as default };
