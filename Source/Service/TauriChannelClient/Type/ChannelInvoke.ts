/** Tauri invoke signature this module needs. */

type TypeChannelInvoke = (
	Command: string,

	Args?: Record<string, unknown>,
) => Promise<unknown>;

export type { TypeChannelInvoke as default };
