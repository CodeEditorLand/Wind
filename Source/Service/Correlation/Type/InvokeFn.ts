/** Tauri invoke signature this module needs - no dependency on the Tauri types. */

type TypeInvokeFunction = (
	Command: string,

	Args?: Record<string, unknown>,
) => Promise<unknown>;

export type { TypeInvokeFunction as default };
