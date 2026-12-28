/**
 * Build the renderer plan for a route: the transport selection plus the
 * family flags (headless, embedded, remote, offline, multi-window/workspace/host)
 * that route branches read instead of re-deriving them.
 */

import type RendererPlan from "./RendererPlanType.js";

import type Route from "../Contract/Route.js";

import SelectTransport from "./SelectTransport.js";

export default (Route: Route): RendererPlan => {

	const Selection = SelectTransport(Route);

	const Bridge: RendererPlan["Bridge"] =
		Selection.MainProcessService === "gRPCChannelClient" ||
		Selection.Renderer === "VinegRPC" ||
		Selection.Renderer === "VinegRPCWeb"
			? "gRPCChannelClient"
			: Selection.Renderer === "TauriChannel" ||
				  Selection.Renderer === "TauriEvents"
				? Selection.MainProcessService
				: Selection.Renderer;

	return {
		Bridge,

		Embedded:
			(Route.Workbench === "Bundled" || Route.Workbench === "Embedded") &&
			Route.Shell === "Tauri",

		Headless: Route.Shell === "Node",

		Hosts: Route.Axes.Hosts,

		LegacyEvents: Selection.LegacyEvents,

		MainProcessService: Selection.MainProcessService,

		Offline: Route.Axes.Offline,

		Remote: Route.Workbench === "RemoteWeb",

		Renderer: Selection.Renderer,

		Windows: Route.Axes.Windows,

		Workspace: Route.Axes.Workspace,
	};
};
