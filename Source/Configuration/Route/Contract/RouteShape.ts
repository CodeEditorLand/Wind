/** A partial route used by the profile/variant/overlay mapping tables. */

import type Route from "./Route.js";

type ContractRouteShape = Pick<
	Route,
	"Shell" | "Workbench" | "ExtensionHost" | "Transport" | "Compile"
>;

export type { ContractRouteShape as default };
