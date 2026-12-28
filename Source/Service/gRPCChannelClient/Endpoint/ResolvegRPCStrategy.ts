/** Resolve the renderer transport strategy from an explicit shell or the runtime. */

import type gRPCTransportStrategy from "../Contract/Transport/gRPCTransportStrategy.js";

export default (Shell?: string): gRPCTransportStrategy => {

	if (Shell !== undefined)

		return Shell === "Node" ? "NativeH2" : "ConnectWeb";

	return typeof (globalThis as { process?: { versions?: { node?: string } } })
		.process?.versions?.node === "string"
		? "NativeH2"
		: "ConnectWeb";
};
