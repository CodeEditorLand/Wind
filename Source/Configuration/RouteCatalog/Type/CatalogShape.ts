/** One route shape in the catalog. */

import type {
	CompileValue,
	ExtensionHostValue,
	ShellValue,
	TransportValue,
	WorkbenchValue,
} from "../../Route.js";

export default interface Interface {

	readonly Shell: ShellValue;

	readonly Workbench: WorkbenchValue;

	readonly ExtensionHost: ExtensionHostValue;

	readonly Transport: TransportValue;

	readonly Compile: readonly CompileValue[];
}
