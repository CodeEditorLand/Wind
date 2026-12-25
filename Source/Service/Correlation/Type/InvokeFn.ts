/** Tauri invoke signature this module needs - no dependency on the Tauri types. */

type Type = (
	Command: string,

	Args?: Record<string, unknown>,
) => Promise<unknown>;

export type { Type as default };
