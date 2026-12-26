/**
 * Resolve the host's Tauri invoke function.
 *
 * Tauri v2 with `withGlobalTauri` exposes `window.__TAURI__.core.invoke`; older
 * and global builds use `window.__TAURI__.invoke`; a page whose content script
 * injected only the internals exposes `window.__TAURI_INTERNALS__.invoke`.
 * Returns `undefined` outside Tauri; callers raise `IPCChannelError` instead of
 * silently degrading.
 */

import type { InvokeFn } from "../../Correlation.js";

export default (): InvokeFn | undefined => {

	const Host = (globalThis as any).window;

	if (Host === undefined) return undefined;

	const Invoke =
		Host.__TAURI__?.core?.invoke ??
		Host.__TAURI__?.invoke ??
		Host.__TAURI_INTERNALS__?.invoke;

	return typeof Invoke === "function" ? (Invoke as InvokeFn) : undefined;
};
