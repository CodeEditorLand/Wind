/** Tauri event listen signature this module needs. */

type TypeChannelListen = (
	Event: string,

	Handler: (Event: { payload: unknown }) => void,
) => Promise<() => void>;

export type { TypeChannelListen as default };
