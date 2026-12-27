/** Global IPC tier from the resolved Route, defaulting to `"Mountain"`. */

import { TierOf, WindRoute } from "../../../Configuration/Route.js";

declare const __LandTier_IPC__: string | undefined;

const Value: string =
	typeof __LandTier_IPC__ === "string" && __LandTier_IPC__.length > 0
		? __LandTier_IPC__
		: (TierOf(WindRoute, "IPC") ?? "Mountain");

export default Value;
