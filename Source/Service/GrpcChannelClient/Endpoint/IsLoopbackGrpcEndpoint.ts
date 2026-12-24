/** Whether one gRPC endpoint is loopback (the only case without `CaPath`). */

import IsLoopbackGrpcHost from "./IsLoopbackGrpcHost.js";

export default (Endpoint: string | URL): boolean => {
	try {
		const Url = typeof Endpoint === "string" ? new URL(Endpoint) : Endpoint;

		return IsLoopbackGrpcHost(Url.hostname);
	} catch {
		return false;
	}
};
