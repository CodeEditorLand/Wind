/** Resolve the renderer transport strategy from an explicit shell or the runtime. */

import type GrpcTransportStrategy from "../Contract/Transport/GrpcTransportStrategy.js";

export default (Shell?: string): GrpcTransportStrategy => {
	if (Shell !== undefined)
		return Shell === "Node" ? "NativeH2" : "ConnectWeb";

	return typeof (globalThis as { process?: { versions?: { node?: string } } })
		.process?.versions?.node === "string"
		? "NativeH2"
		: "ConnectWeb";
};
