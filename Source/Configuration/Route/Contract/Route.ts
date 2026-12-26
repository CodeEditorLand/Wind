/** The single resolved route record Wind consumes. */

import type CompileValue from "../Dimension/CompileValue.js";

import type ExtensionHostValue from "../Dimension/ExtensionHostValue.js";

import type RouteAxes from "./RouteAxes.js";

import type ShellValue from "../Dimension/ShellValue.js";

import type TransportValue from "../Dimension/TransportValue.js";

import type WorkbenchValue from "../Dimension/WorkbenchValue.js";

export default interface Interface {

	/** Route name (`Server`, `Sidecar`, `Static`, `IPC`, `Bundled`, `Remote`, `Legacy`, ...). */
	readonly Name: string;

	/** Sky shell variant name preserved from the manifest (`Mountain`, `Bundled/Workbench`, ...). */
	readonly Variant: string;

	readonly Shell: ShellValue;

	readonly Workbench: WorkbenchValue;

	readonly ExtensionHost: ExtensionHostValue;

	readonly Transport: TransportValue;

	readonly Compile: readonly CompileValue[];

	/** Extra route axes (window/workspace/host mode, offline). */
	readonly Axes: RouteAxes;

	/** Ten-char `ProductFlavor` code (e.g. `IWTNMMMMMM`). */
	readonly ProductFlavor: string;

	/** Overlay names applied to the route (e.g. `RustOnly`, `Shim`). */
	readonly Flavor: readonly string[];

	/** Resolved `Tier*` values keyed without the `Tier` prefix (`IPC`, `Terminal`, ...). */
	readonly Tiers: Readonly<Record<string, string>>;

	/** Stable digest of the canonical record. */
	readonly Digest: string;
}
