/** Tauri event listen signature this module needs. */

type Type = (
	Event: string,

	Handler: (Event: { payload: unknown }) => void,
) => Promise<() => void>;

export type { Type as default };
