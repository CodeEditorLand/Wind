/** Named `LandRoute` presets (`Server`, `Sidecar`, `Static`, `IPC`, `Bundled`, `Remote`, `Legacy`). */

import type MappingRow from "../Contract/MappingRow.js";

const Value: Readonly<Record<string, MappingRow>> = {

	Bundled: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	BundledVineGRPCWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Bundled",
	},

	Electron: {
		Compile: ["Desktop"],

		ExtensionHost: "ServerNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Desktop",
	},

	Embedded: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Embedded",
	},

	Grove: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "GroveWASM",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	GroveWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "GroveWASM",

		Shell: "Browser",

		Transport: "WebSocketDirect",

		Workbench: "Bundled",
	},

	Headless: {
		Compile: ["ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Node",

		Transport: "WebSocketDirect",

		Workbench: "None",
	},

	HeadlessWorker: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Node",

		Transport: "WebSocketDirect",

		Workbench: "None",
	},

	IPC: {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	Legacy: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriEvents",

		Workbench: "Sky",
	},

	Minimal: {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Embedded",
	},

	Offline: {
		Axes: { Offline: true },

		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	Remote: {
		Compile: ["Static"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "RemoteWeb",
	},

	Server: {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	ServerBrowser: {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Browser",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	ServerNode: {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Node",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	Sidecar: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	Sky: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Sky",
	},

	SkyVineGRPCWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Sky",
	},

	Static: {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	VineGRPC: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPC",

		Workbench: "Static",
	},

	VineGRPCWeb: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Static",
	},

	Worker: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	WorkerBrowser: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Browser",

		Transport: "WebSocketDirect",

		Workbench: "Bundled",
	},

	WorkerVineGRPCWeb: {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Static",
	},
};

export default Value;
