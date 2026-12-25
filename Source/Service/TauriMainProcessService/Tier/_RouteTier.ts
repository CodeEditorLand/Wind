/** Route prefix → the tier that serves it; unknown prefixes fall to `_TierIPC`. */

import _ReadTier from "./_ReadTier.js";

import { ChannelRouteTier } from "../../../IPC/ChannelRouteMap.js";

const Value: Readonly<Record<string, string>> = Object.fromEntries(
	Object.entries(ChannelRouteTier).map(([Prefix, Capability]) => [
		Prefix,

		_ReadTier(Capability) ?? "Mountain",
	]),
);

export default Value;
