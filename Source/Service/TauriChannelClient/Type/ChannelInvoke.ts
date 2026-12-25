/** Tauri invoke signature this module needs. */

type Type = (
	Command: string,

	Args?: Record<string, unknown>,
) => Promise<unknown>;

export type { Type as default };
