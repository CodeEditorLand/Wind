/** Subscribe once to Tauri's `tauri://drag-drop` event and record its paths. */

import State from "./State.js";

import RecordDroppedPaths from "./RecordDroppedPaths.js";

export default (): void => {

	if (State.ListenerInstalled) return;

	if (typeof window === "undefined") return;

	State.ListenerInstalled = true;

	const OnDrop = (Event: unknown): void => {
		const Paths = (Event as { payload?: { paths?: unknown } })?.payload
			?.paths;

		if (Array.isArray(Paths)) RecordDroppedPaths(Paths);
	};

	try {
		const GlobalListen = (window as any).__TAURI__?.event?.listen;

		if (typeof GlobalListen === "function") {
			void Promise.resolve(
				GlobalListen("tauri://drag-drop", OnDrop),
			).catch(() => {});

			return;
		}

		// Without the global event API the imported `listen` reaches
		// `__TAURI_INTERNALS__`; a page with neither has no Tauri event bridge.
		if ((window as any).__TAURI_INTERNALS__ === undefined) return;

		void import("@tauri-apps/api/event")
			.then(({ listen }) => listen("tauri://drag-drop", OnDrop as any))
			.catch(() => {});
	} catch {
		/* no Tauri event bridge - the pseudo-path fallback stays in effect */
	}
};
