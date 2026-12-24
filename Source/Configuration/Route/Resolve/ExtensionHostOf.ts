/** Map `TierExtensionHost` to the route's ExtensionHost value. */

import type ExtensionHostValue from "../Dimension/ExtensionHostValue.js";

export default (
	TierExtensionHost: string | undefined,
): ExtensionHostValue => {
	if (TierExtensionHost === "WebWorker") return "WebWorker";

	if (TierExtensionHost === "Disabled") return "None";

	return "CocoonNode";
};
