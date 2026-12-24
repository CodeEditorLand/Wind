/** Per-window / per-host renderer registry. */

import type RendererService from "./RendererService.js";
import type { RendererPlan as RendererPlanType, Route } from "../../../Configuration/Route.js";

export default interface Interface {
	/** Return the cached service for `WindowID`, creating it on first use. */
	ForWindow(WindowID: number | string): RendererService;

	/** Return the cached service for `HostID`, creating it on first use. */
	ForHost(HostID: string): RendererService;

	/** Dispose and drop one scope key (`window:<id>` / `host:<id>`). */
	Dispose(Key: string): boolean;

	/** Dispose and drop one window scope. */
	DisposeWindow(WindowID: number | string): boolean;

	/** Dispose and drop one host scope. */
	DisposeHost(HostID: string): boolean;

	/** Live scope keys. */
	Keys(): string[];

	/** Number of live scoped services. */
	Size(): number;

	/** The route this registry was built for. */
	readonly Route: Route;

	/** The renderer plan of the route. */
	readonly Plan: RendererPlanType;

	/** Multiplicity axes of the route (`Windows`/`Workspace`/`Hosts`). */
	readonly Multiplicity: {
		readonly Windows: RendererPlanType["Windows"];

		readonly Workspace: RendererPlanType["Workspace"];

		readonly Hosts: RendererPlanType["Hosts"];
	};
}
