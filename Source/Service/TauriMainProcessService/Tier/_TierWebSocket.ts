import {
	CapabilityDefault,
	CapabilityName,
} from "@codeeditorland/common/Generated/FeatureCore/Capability.js";

import _ReadTier from "./_ReadTier.js";

declare const __LandTier_WebSocket__: string | undefined;

const Value: string =
	typeof __LandTier_WebSocket__ === "string" &&
	__LandTier_WebSocket__.length > 0
		? __LandTier_WebSocket__
		: (_ReadTier(CapabilityName.WebSocket) ?? CapabilityDefault.WebSocket);

export default Value;
