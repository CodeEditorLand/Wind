import _ReadTier from "./_ReadTier.js";

declare const __LandTier_WebSocket__: string | undefined;

const Value: string =
	typeof __LandTier_WebSocket__ === "string" &&
	__LandTier_WebSocket__.length > 0
		? __LandTier_WebSocket__
		: (_ReadTier("WebSocket") ?? "Disabled");

export default Value;
