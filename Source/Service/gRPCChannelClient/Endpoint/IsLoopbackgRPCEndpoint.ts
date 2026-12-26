/** Whether one gRPC endpoint is loopback (the only case without `CaPath`). */

import IsLoopbackgRPCHost from "./IsLoopbackgRPCHost.js";

export default (Endpoint: string | URL): boolean => {

	try {
		return IsLoopbackgRPCHost(
			(typeof Endpoint === "string" ? new URL(Endpoint) : Endpoint)
				.hostname,
		);
	} catch {
		return false;
	}
};
