/**
 * # Wind/Source/Service/RendererRegistry.ts: per-window / per-host renderer registry for multi-* routes.
 *
 * @module Service/RendererRegistry
 *
 * ## Contract
 *
 * - `CreateRendererRegistry(Route?, Create?)` returns a registry that owns one
 *   `TauriMainProcessService` per renderer scope key: `window:<WindowID>`
 *   (`ForWindow`) and `host:<HostID>` (`ForHost`). The same key returns the
 *   same instance (including its channel cache); different keys return
 *   distinct instances, so multi-window (R35) and multi-host (R16/R37) routes
 *   never share a channel cache across windows/hosts.
 * - `Dispose(Key)` / `DisposeWindow(WindowID)` / `DisposeHost(HostID)` drop
 *   and dispose one instance; `Keys()` and `Size()` report the live set.
 * - `Plan` is `RendererPlan(Route)`; `Multiplicity` exposes the route's
 *   `Windows`/`Workspace`/`Hosts` axes. A headless route (`Plan.Headless`, R33/
 *   R34) has no window renderer: `ForWindow`/`ForHost` throw
 *   `RendererRegistry: headless route has no renderer` instead of creating one.
 * - `Create(Key, Kind, ID)` defaults to `new TauriMainProcessService(ID)` (a
 *   numeric window id; string ids map to `Number(ID) || 0`).
 * - `MUST` create each keyed instance once; `Test/RendererRegistry.test.ts`
 *   proves caching, isolation, disposal and the headless refusal.
 *
 * ## Limits
 *
 * - Multi-window/workspace/host multiplicity itself is owned by Mountain (N
 *   webview windows, N extension hosts, workspace routing); Wind only keys its
 *   own per-window/per-host renderer instances here.
 * - Does not register DOM listeners or manage window lifecycle events; the
 *   shell disposes a window with `DisposeWindow`.
 */

import {
	RendererPlan,
	WindRoute,
	type RendererPlan as RendererPlanType,
	type Route,
} from "../Configuration/Route.js";

import { TauriMainProcessService } from "./TauriMainProcessService.js";

/** Scope kind for a renderer instance. */
export type RendererScope = "Window" | "Host";

/** Factory creating one renderer service for a scope key. */
export type RendererFactory = (
	Key: string,

	Kind: RendererScope,

	ID: number | string,
) => TauriMainProcessService;

/** Per-window / per-host renderer registry. */
export interface RendererRegistry {

	/** Return the cached service for `WindowID`, creating it on first use. */
	ForWindow(WindowID: number | string): TauriMainProcessService;

	/** Return the cached service for `HostID`, creating it on first use. */
	ForHost(HostID: string): TauriMainProcessService;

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

const WindowKey = (WindowID: number | string): string => `window:${WindowID}`;

const HostKey = (HostID: string): string => `host:${HostID}`;

/**
 * Build a renderer registry for a route: one `TauriMainProcessService` per
 * window/host scope key, refused on headless routes.
 */
export function CreateRendererRegistry(
	Route: Route = WindRoute,

	Create: RendererFactory = (_Key, _Kind, ID) =>
		new TauriMainProcessService(
			typeof ID === "number" ? ID : Number(ID) || 0,
		),
): RendererRegistry {

	const Plan = RendererPlan(Route);

	const Instances = new Map<string, TauriMainProcessService>();

	const Resolve = (
		Key: string,

		Kind: RendererScope,

		ID: number | string,
	): TauriMainProcessService => {
		if (Plan.Headless) {
			throw new Error("RendererRegistry: headless route has no renderer");
		}

		const Existing = Instances.get(Key);

		if (Existing !== undefined) return Existing;

		const Created = Create(Key, Kind, ID);

		Instances.set(Key, Created);

		return Created;
	};

	const Dispose = (Key: string): boolean => {
		const Existing = Instances.get(Key);

		if (Existing === undefined) return false;

		Existing.dispose();

		Instances.delete(Key);

		return true;
	};

	return {
		Dispose,

		DisposeHost: (HostID: string) => Dispose(HostKey(HostID)),

		DisposeWindow: (WindowID: number | string) =>
			Dispose(WindowKey(WindowID)),

		ForHost: (HostID: string) => Resolve(HostKey(HostID), "Host", HostID),

		ForWindow: (WindowID: number | string) =>
			Resolve(WindowKey(WindowID), "Window", WindowID),

		Keys: () => Array.from(Instances.keys()),

		Multiplicity: {
			Hosts: Plan.Hosts,

			Windows: Plan.Windows,

			Workspace: Plan.Workspace,
		},

		Plan,

		Route,

		Size: () => Instances.size,
	};
}
