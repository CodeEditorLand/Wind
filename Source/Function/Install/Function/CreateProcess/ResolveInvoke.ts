/** Resolve the host's Tauri invoke function, or `undefined` outside Tauri. */

export default ():
	| ((Command: string, Args?: Record<string, unknown>) => Promise<unknown>)

	| undefined => {

	if (typeof window === "undefined") return undefined;

	const Host = window as any;

	const Invoke =
		Host.__TAURI__?.core?.invoke ??
		Host.__TAURI__?.invoke ??
		Host.__TAURI_INTERNALS__?.invoke;

	return typeof Invoke === "function" ? Invoke : undefined;
};
