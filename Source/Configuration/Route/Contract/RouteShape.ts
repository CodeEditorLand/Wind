/** A partial route used by the profile/variant/overlay mapping tables. */

import type Route from "./Route.js";

type Type = Pick<
	Route,

	"Shell" | "Workbench" | "ExtensionHost" | "Transport" | "Compile"
>;

export type { Type as default };
