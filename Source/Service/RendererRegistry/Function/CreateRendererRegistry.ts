/**
 * Build a renderer registry for a route: one `TauriMainProcessService` per
 * window/host scope key, refused on headless routes.
 */

import {
	RendererPlan,
	WindRoute,
	type Route,
} from "../../../Configuration/Route.js";

import type RendererFactory from "../Type/RendererFactory.js";

import type RendererRegistry from "../Type/RendererRegistry.js";

import type RendererScope from "../Type/RendererScope.js";

import type RendererService from "../Type/RendererService.js";

import HostKey from "../Value/HostKey.js";

import WindowKey from "../Value/WindowKey.js";

import DefaultRendererFactory from "./DefaultRendererFactory.js";

export default (
	Route: Route = WindRoute,

	Create: RendererFactory = DefaultRendererFactory(Route),
): RendererRegistry => {
	const Plan = RendererPlan(Route);

	const Instances = new Map<string, RendererService>();

	const Resolve = (
		Key: string,

		Kind: RendererScope,

		ID: number | string,
	): RendererService => {
		if (Plan.Headless) {
			throw new Error("RendererRegistry: headless route has no renderer");
		}

		if (Plan.MainProcessService === "None") {
			throw new Error(
				`RendererRegistry: route ${Route.Route} has no Wind renderer transport (renderer ${Plan.Renderer})`,
			);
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
};
