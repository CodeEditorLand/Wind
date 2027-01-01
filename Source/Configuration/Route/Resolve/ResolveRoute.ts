/**
 * Resolve the single route record from the manifest fields or the legacy
 * environment. Throws `Route.Refused: ...` when invariants fail.
 */

import { EncodeBoundaryJSON } from "@codeeditorland/common/Target/Function/Boundary.js";

import { RouteCatalog } from "../../RouteCatalog.js";

import type MappingRow from "../Contract/MappingRow.js";

import type Route from "../Contract/Route.js";

import type RouteAxes from "../Contract/RouteAxes.js";

import type ExtensionHostValue from "../Dimension/ExtensionHostValue.js";

import type HostMode from "../Dimension/HostMode.js";

import type ShellValue from "../Dimension/ShellValue.js";

import type TransportValue from "../Dimension/TransportValue.js";

import type WindowMode from "../Dimension/WindowMode.js";

import type WorkbenchValue from "../Dimension/WorkbenchValue.js";

import type WorkspaceMode from "../Dimension/WorkspaceMode.js";

import ValidateRoute from "../Validate/ValidateRoute.js";

import DefaultProductFlavor from "../Value/DefaultProductFlavor.js";

import DefaultVariant from "../Value/DefaultVariant.js";

import Overlays from "../Value/Overlays.js";

import ProfileRoutes from "../Value/ProfileRoutes.js";

import Profiles from "../Value/Profiles.js";

import RoutePresets from "../Value/RoutePresets.js";

import ShellVariants from "../Value/ShellVariants.js";

import CompileOf from "./CompileOf.js";

import CurrentEnv from "./CurrentEnv.js";

import DigestOf from "./DigestOf.js";

import ExtensionHostOf from "./ExtensionHostOf.js";

import TiersOf from "./TiersOf.js";

export default (
	Env: Record<string, string | undefined> = CurrentEnv(),
): Route => {
	const Manifest =
		Env["LandShell"] !== undefined ||
		Env["LandWorkbench"] !== undefined ||
		Env["LandExtensionHost"] !== undefined ||
		Env["LandTransport"] !== undefined ||
		Env["LandCompile"] !== undefined ||
		Env["LandRoute"] !== undefined;

	const Variant = Env["LandVariant"] ?? Env["Variant"] ?? DefaultVariant;

	const Profile = Env["LandProfile"] ?? Env["Profile"];

	const Preset = Env["LandRoute"]
		? (RoutePresets[Env["LandRoute"]!]?.Body ??
			RouteCatalog[Env["LandRoute"]!]?.Body.Shape)
		: undefined;

	const CatalogEntry = Env["LandRoute"]
		? RouteCatalog[Env["LandRoute"]!]?.Body
		: undefined;

	if (Env["LandRoute"] && !Preset) {
		throw new Error(
			`Route.Refused: LandRoute '${Env["LandRoute"]}' is unknown (known: ${Object.keys(RoutePresets).join(", ")}, ${Object.keys(RouteCatalog).join(", ")})`,
		);
	}

	const NamedVariant = ShellVariants[Variant]?.Body;

	// A legacy `Variant` value that is not a shell name may be a flavor
	// expression (`RustOnly+NodeFirst`): keep the default shell and record the
	// overlays, mirroring Maintain's `Build::Variant::Resolve`.
	const VariantFlavor =
		NamedVariant !== undefined
			? []
			: Variant.split(/[+,]/)
					.map((Each) => Each.trim())
					.filter(
						(Each) =>
							Each.length > 0 && Overlays[Each] !== undefined,
					);

	const Base: MappingRow = Manifest
		? {
				...(Preset ?? {}),

				...(Profile ? (Profiles[Profile]?.Body ?? {}) : {}),
			}
		: {
				...(NamedVariant ?? ShellVariants[DefaultVariant]!.Body),

				...(Profile ? (Profiles[Profile]?.Body ?? {}) : {}),
			};

	const Flavor = (
		Env["LandFlavor"] ??
		Env["Flavor"] ??
		VariantFlavor.join("+")
	)
		.split(/[+,]/)
		.map((Each) => Each.trim())
		.filter((Each) => Each.length > 0);

	const Tiers = TiersOf(Env);

	let ProductFlavor =
		Env["ProductFlavor"] ?? Base.ProductFlavor ?? DefaultProductFlavor;

	for (const Name of Flavor) {
		const Overlay = Overlays[Name]?.Body;

		if (!Overlay) continue;

		if (Env["ProductFlavor"] === undefined && Overlay.ProductFlavor) {
			ProductFlavor = Overlay.ProductFlavor;
		}

		for (const [Key, Value] of Object.entries(Overlay.Tiers ?? {})) {
			if (Env[`Tier${Key}`] === undefined) Tiers[Key] = Value;
		}
	}

	const Shell = (Env["LandShell"] ?? Base.Shell ?? "Tauri") as ShellValue;

	const Workbench = (Env["LandWorkbench"] ??
		Base.Workbench ??
		"Sky") as WorkbenchValue;

	const ExtensionHost = (Env["LandExtensionHost"] ??
		(Env["TierExtensionHost"] !== undefined
			? ExtensionHostOf(Env["TierExtensionHost"])
			: (Base.ExtensionHost ?? "CocoonNode"))) as ExtensionHostValue;

	const Transport = (Env["LandTransport"] ??
		Base.Transport ??
		"TauriChannel") as TransportValue;

	const LegacyCompile = Base.Compile ?? ["Static"];

	const Compile =
		Env["LandCompile"] !== undefined
			? CompileOf(Env["LandCompile"])
			: ExtensionHost === "None" && !Manifest
				? LegacyCompile.filter((Each) => Each !== "ExtensionHost")
				: LegacyCompile;

	// Route-inherent ExtensionHost tier: a route without an extension host
	// reports `Disabled`, every hosted route reports `Process`. An explicit
	// `TierExtensionHost`, injected tier or overlay delta still wins.
	const InjectedTiers =
		(globalThis as { __LandTiers?: Record<string, unknown> }).__LandTiers ??
		{};

	const OverlayTier =
		Flavor.some(
			(Each) =>
				Overlays[Each]?.Body.Tiers?.["ExtensionHost"] !== undefined,
		) === true;

	if (
		Env["TierExtensionHost"] === undefined &&
		InjectedTiers["ExtensionHost"] === undefined &&
		InjectedTiers["TierExtensionHost"] === undefined &&
		!OverlayTier
	) {
		Tiers["ExtensionHost"] =
			ExtensionHost === "None" ? "Disabled" : "Process";
	}

	const DefaultAxes: RouteAxes = {
		Hosts: "Single",

		Offline: false,

		Windows: "Single",

		Workspace: "Single",
	};

	const BaseAxes =
		CatalogEntry?.Axes ?? (Preset as MappingRow | undefined)?.Axes ?? {};

	const Axes: RouteAxes = {
		Hosts: (Env["LandHosts"] ??
			BaseAxes.Hosts ??
			DefaultAxes.Hosts) as HostMode,

		Offline:
			Env["LandOffline"] !== undefined
				? Env["LandOffline"] === "true" || Env["LandOffline"] === "1"
				: (BaseAxes.Offline ?? DefaultAxes.Offline),

		Windows: (Env["LandWindows"] ??
			BaseAxes.Windows ??
			DefaultAxes.Windows) as WindowMode,

		Workspace: (Env["LandWorkspace"] ??
			BaseAxes.Workspace ??
			DefaultAxes.Workspace) as WorkspaceMode,
	};

	const Name =
		Env["LandRoute"] ??
		(Profile ? ProfileRoutes[Profile]?.Body.RouteID : undefined) ??
		Base.Name ??
		(Transport === "TauriEvents"
			? "Legacy"
			: Workbench === "Server" || Workbench === "RemoteWeb"
				? "Server"
				: Workbench === "Bundled"
					? Compile.includes("IPC")
						? "IPC"
						: "Bundled"
					: Workbench === "Static"
						? ExtensionHost === "None"
							? "Static"
							: "Sidecar"
						: "Sidecar");

	const Record = {
		Axes,

		Compile,

		ExtensionHost,

		Flavor,

		Name,

		ProductFlavor,

		Shell,

		Tiers,

		Transport,

		Variant,

		Workbench,
	};

	const Errors = ValidateRoute(Record);

	if (Errors.length > 0) {
		throw new Error(`Route.Refused: ${Errors.join("; ")}`);
	}

	const Canonical = EncodeBoundaryJSON(Record);

	return { ...Record, Digest: DigestOf(Canonical) };
};
