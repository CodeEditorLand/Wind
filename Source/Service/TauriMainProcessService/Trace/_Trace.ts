// Inline trace - performance.mark() collected by the build's trace bridge.
// Production bundles fold `__DEV__` to false and drop the mark entirely.

export default (Tag: string, Message: string): void => {

	if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
};

declare const __DEV__: boolean | undefined;
