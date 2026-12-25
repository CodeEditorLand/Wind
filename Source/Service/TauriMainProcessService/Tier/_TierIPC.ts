/** Global IPC tier from the resolved Route, defaulting to `"Mountain"`. */

import { TierOf, WindRoute } from "../../../Configuration/Route.js";

const Value: string = TierOf(WindRoute, "IPC") ?? "Mountain";

export default Value;
