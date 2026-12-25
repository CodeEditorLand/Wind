// `TierIPC` values (from .env.Land via turbo globalEnv):
//   "Mountain"     (default) - all calls go to Mountain/Tauri IPC
//   "NodeDeferred" - Mountain first; fall through to Cocoon on undefined/miss
//   "Node"         - all calls to Cocoon via cocoon:request (pure Node.js)
//
// The tiers and the renderer transport come from the single Route record
// (`../Configuration/Route.js`), which merges the generated `Utility/Tier.ts`
// defaults with the resolved manifest environment; no env copy lives here.
/** Renderer transport selection for this route (legacy `sky://` bridge only when active). */

import { SelectTransport, WindRoute } from "../../../Configuration/Route.js";

const Value = SelectTransport(WindRoute);

export default Value;
