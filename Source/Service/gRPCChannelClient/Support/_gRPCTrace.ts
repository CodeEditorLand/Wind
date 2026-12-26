/** Trace one gRPC client diagnostic through `performance.mark`, never `console.*`. */

export default (Message: string): void => {

	try {
		performance.mark(`land:grpc-client:${Message}`);
	} catch {}
};
