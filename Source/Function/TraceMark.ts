/** Record one `land:<Tag>:<Message>` performance mark in debug builds, ignoring hosts without `performance`. */

export default (Tag: string, Message: string): void => {
	if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

	try {
		performance.mark(`land:${Tag}:${Message}`);
	} catch {}
};

declare const __DEV__: boolean | undefined;
