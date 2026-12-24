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

export { default as RecordDroppedPaths } from "./PathForFile/RecordDroppedPaths.js";

export { default as GetPathForFile } from "./PathForFile/GetPathForFile.js";

export { default as InstallPathForFileListener } from "./PathForFile/InstallPathForFileListener.js";
