/** Resolve the RendererService endpoint (`http(s)://host:port`). */

import EnvValue from "./EnvValue.js";

import HostgRPCValue from "./HostgRPCValue.js";

import InjectedValue from "./InjectedValue.js";

export default (): string => {

	const Full =
		InjectedValue("__LAND_GRPC_ENDPOINT__") ??
		HostgRPCValue("GrpcEndpoint") ??
		EnvValue("LAND_MOUNTAIN_GRPC");

	if (Full) {
		return (/^https?:\/\//.test(Full) ? Full : `http://${Full}`).replace(
			/\/$/,

			"",
		);
	}

	const Host = EnvValue("MOUNTAIN_GRPC_HOST") ?? "127.0.0.1";

	const Port = EnvValue("MOUNTAIN_GRPC_PORT") ?? "50051";

	return `http://${Host.includes(":") && !Host.startsWith("[") ? `[${Host}]` : Host}:${Port}`;
};
