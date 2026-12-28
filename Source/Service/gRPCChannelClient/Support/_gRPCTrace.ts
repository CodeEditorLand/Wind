/** Trace one gRPC client diagnostic through `performance.mark`, never `console.*`. */

export default (Message: string): void => {

	if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

	try {
		performance.mark(`land:grpc-client:${Message}`);
	} catch {}
};

declare const __DEV__: boolean | undefined;
