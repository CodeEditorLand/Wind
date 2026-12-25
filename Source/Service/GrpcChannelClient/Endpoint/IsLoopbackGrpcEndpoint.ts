/** Whether one gRPC endpoint is loopback (the only case without `CaPath`). */

import IsLoopbackGrpcHost from "./IsLoopbackGrpcHost.js";

export default (Endpoint: string | URL): boolean => {
	try {
		return IsLoopbackGrpcHost(
			(typeof Endpoint === "string" ? new URL(Endpoint) : Endpoint)
				.hostname,
		);
	} catch {
		return false;
	}
};
