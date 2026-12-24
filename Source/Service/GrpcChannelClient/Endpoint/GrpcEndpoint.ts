/** Resolve the RendererService endpoint (`http(s)://host:port`). */

import EnvValue from "./EnvValue.js";
import HostGrpcValue from "./HostGrpcValue.js";
import InjectedValue from "./InjectedValue.js";

export default (): string => {
	const Full =
		InjectedValue("__LAND_GRPC_ENDPOINT__") ??
		HostGrpcValue("GrpcEndpoint") ??
		EnvValue("LAND_MOUNTAIN_GRPC");

	if (Full) {
		const Normalized = /^https?:\/\//.test(Full) ? Full : `http://${Full}`;

		return Normalized.replace(/\/$/, "");
	}

	const Host = EnvValue("MOUNTAIN_GRPC_HOST") ?? "127.0.0.1";

	const Port = EnvValue("MOUNTAIN_GRPC_PORT") ?? "50051";

	const Formatted =
		Host.includes(":") && !Host.startsWith("[") ? `[${Host}]` : Host;

	return `http://${Formatted}:${Port}`;
};
