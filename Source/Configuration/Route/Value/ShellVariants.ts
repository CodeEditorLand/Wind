/** The ten Sky shell variants, preserved as route mappings. */

import type MappingRow from "../Contract/MappingRow.js";

const Value: Readonly<Record<string, MappingRow>> = {

	Browser: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Sky",
	},

	BrowserProxy: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Sky",
	},

	"Bundled/Browser": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"Bundled/Electron": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Bundled",
	},

	"Bundled/Sessions": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"Bundled/Workbench": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	Electron: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Sky",
	},

	Mountain: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"Mountain/WebviewHost": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	Node: {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Node",

		Transport: "None",

		Workbench: "Sky",
	},
};

export default Value;
