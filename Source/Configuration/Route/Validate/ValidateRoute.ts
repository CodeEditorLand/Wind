/**
 * Validate a route record against the route invariants.
 * Returns one message per violation, each naming the offending field.
 */

import type Route from "../Contract/Route.js";

import type RouteAxes from "../Contract/RouteAxes.js";

export default (
	Route: Pick<
		Route,

		"Shell" | "Workbench" | "ExtensionHost" | "Transport" | "Compile"
	> & {
		readonly Axes?: RouteAxes;
	},
): string[] => {

	const Errors: string[] = [];

	if (Route.Workbench === "Server") {
		if (Route.ExtensionHost !== "ServerNode") {
			Errors.push(
				`Workbench=Server requires ExtensionHost=ServerNode (got ${Route.ExtensionHost})`,
			);
		}

		if (Route.Transport !== "ServerWS") {
			Errors.push(
				`Workbench=Server requires Transport=ServerWS (got ${Route.Transport})`,
			);
		}

		if (!Route.Compile.includes("Server")) {
			Errors.push("Workbench=Server requires Compile including Server");
		}
	}

	if (
		Route.Transport === "ServerWS" &&
		Route.Workbench !== "Server" &&
		Route.Workbench !== "RemoteWeb"
	) {
		Errors.push(
			`Transport=ServerWS requires Workbench=Server|RemoteWeb (got ${Route.Workbench})`,
		);
	}

	if (
		(Route.Transport === "TauriIPC" ||
			Route.Transport === "TauriChannel" ||
			Route.Transport === "TauriEvents") &&
		Route.Shell !== "Tauri"
	) {
		Errors.push(
			`Transport=${Route.Transport} requires Shell=Tauri (got ${Route.Shell})`,
		);
	}

	if (Route.Transport === "VinegRPC" && Route.Shell !== "Tauri") {
		Errors.push(
			`Transport=VinegRPC requires Shell=Tauri (got ${Route.Shell})`,
		);
	}

	if (
		Route.Transport === "VinegRPCWeb" &&
		Route.Shell !== "Tauri" &&
		Route.Shell !== "Browser"
	) {
		Errors.push(
			`Transport=VinegRPCWeb requires Shell=Tauri|Browser (got ${Route.Shell})`,
		);
	}

	if (
		(Route.Transport === "VinegRPC" || Route.Transport === "VinegRPCWeb") &&
		Route.Workbench !== "Static" &&
		Route.Workbench !== "Bundled" &&
		Route.Workbench !== "Sky" &&
		Route.Workbench !== "Embedded"
	) {
		Errors.push(
			`Transport=${Route.Transport} requires Workbench=Static|Bundled|Sky|Embedded (got ${Route.Workbench})`,
		);
	}

	if (Route.Shell === "Electron" && Route.Transport !== "ElectronIPC") {
		Errors.push(
			`Shell=Electron requires Transport=ElectronIPC (got ${Route.Transport})`,
		);
	}

	if (Route.Shell !== "Electron" && Route.Transport === "ElectronIPC") {
		Errors.push(
			`Transport=ElectronIPC requires Shell=Electron (got ${Route.Shell})`,
		);
	}

	if (
		(Route.Workbench === "Static" ||
			Route.Workbench === "Bundled" ||
			Route.Workbench === "Sky" ||
			Route.Workbench === "Embedded") &&
		Route.ExtensionHost === "None" &&
		(Route.Compile.includes("ExtensionHost") ||
			Route.Compile.includes("ExtensionHostWorker"))
	) {
		Errors.push(
			"ExtensionHost=None forbids Compile including ExtensionHost or ExtensionHostWorker",
		);
	}

	if (
		Route.Workbench !== "Server" &&
		Route.Workbench !== "RemoteWeb" &&
		Route.Compile.includes("Server")
	) {
		Errors.push(
			`Workbench=${Route.Workbench} forbids Compile including Server`,
		);
	}

	if (
		Route.Transport === "WebSocketDirect" &&
		Route.Shell !== "Browser" &&
		Route.Shell !== "Tauri" &&
		Route.Shell !== "Node"
	) {
		Errors.push(
			`Transport=WebSocketDirect requires Shell=Browser|Tauri|Node (got ${Route.Shell})`,
		);
	}

	const Axes = Route.Axes;

	if (Axes !== undefined) {
		if (Axes.Windows === "Multi" && Route.Shell === "Node") {
			Errors.push(
				"Axes.Windows=Multi requires a windowed Shell (got Node)",
			);
		}

		if (Axes.Workspace === "Multi" && Route.Shell === "Node") {
			Errors.push(
				"Axes.Workspace=Multi requires a windowed Shell (got Node)",
			);
		}

		if (Axes.Hosts === "Multi" && Route.ExtensionHost === "None") {
			Errors.push(
				"Axes.Hosts=Multi requires ExtensionHost != None (got None)",
			);
		}

		if (
			Axes.Offline &&
			(Route.Shell === "Node" ||
				Route.Shell === "Electron" ||
				(Route.Workbench !== "Bundled" && Route.Workbench !== "Static"))
		) {
			Errors.push(
				`Axes.Offline requires Shell=Browser|Tauri and Workbench=Bundled|Static (got Shell=${Route.Shell}, Workbench=${Route.Workbench})`,
			);
		}
	}

	return Errors;
};
