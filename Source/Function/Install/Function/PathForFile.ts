/**
 * # Wind/Source/Function/Install/Function/PathForFile.ts: maps dropped `File` objects to their host paths.
 *
 * @module Function/Install/Function/PathForFile
 *
 * ## Contract
 *
 * - `RecordDroppedPaths(Paths) -> void`: stores the host paths from one Tauri `tauri://drag-drop` payload (newest appended last), ignoring non-strings.
 * - `GetPathForFile(File) -> string`: returns the most recently dropped host path whose basename equals `File.name`, else `file://<name>` (the browser-observable pseudo-path used before a drop supplied a real path).
 * - `InstallPathForFileListener() -> void`: subscribes once to Tauri's `tauri://drag-drop` event through `window.__TAURI__.event.listen` or (when `__TAURI_INTERNALS__` exists) the imported `@tauri-apps/api/event` `listen`, and records `payload.paths`; a page with neither bridge or a rejected listen is ignored.
 *
 * ## Limits
 *
 * - Matching is by basename only: two dropped files with the same name cannot be distinguished, and a `File` created by an `<input type="file">` has no recorded host path.
 * - The listener is never removed; it lives for the page lifetime.
 *
 * Because: `webUtils.getPathForFile` previously returned `file://<name>` for every file; Tauri's drag-drop event is the only place the host path is observable from the webview.
 */

/** Host paths from the most recent Tauri drag-drop payload, newest last. */
const DroppedPaths: string[] = [];

/** Whether the `tauri://drag-drop` listener has been installed. */
let ListenerInstalled = false;

/** Record the host paths carried by one drag-drop payload. */
export function RecordDroppedPaths(Paths: readonly unknown[]): void {

	for (const Path of Paths) {
		if (typeof Path === "string" && Path.length > 0) DroppedPaths.push(Path);
	}
}

/** Basename of a host path without its trailing separators. */
function Basename(Path: string): string {

	const Trimmed = Path.replace(/[\\/]+$/, "");

	const Parts = Trimmed.split(/[\\/]/);

	return Parts[Parts.length - 1] ?? "";
}

/**
 * Resolve the host path for a dropped `File` by basename, falling back to the
 * browser pseudo-path when no drop supplied a matching path.
 */
export function GetPathForFile(File: { name?: unknown }): string {

	const Name = typeof File?.name === "string" ? File.name : "";

	if (Name.length > 0) {
		for (let Index = DroppedPaths.length - 1; Index >= 0; Index -= 1) {
			const Candidate = DroppedPaths[Index]!;

			if (Basename(Candidate) === Name) return Candidate;
		}
	}

	return `file://${Name}`;
}

/** Subscribe once to Tauri's `tauri://drag-drop` event and record its paths. */
export function InstallPathForFileListener(): void {

	if (ListenerInstalled) return;

	if (typeof window === "undefined") return;

	ListenerInstalled = true;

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
}
