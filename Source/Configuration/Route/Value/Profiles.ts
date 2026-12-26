/** Existing and proposed route profiles, preserved as mappings. */

import type MappingRow from "../Contract/MappingRow.js";

const Value: Readonly<Record<string, MappingRow>> = {

	"bundler-preparation": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Static",
	},

	debug: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Sky",
	},

	"debug-browser-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"debug-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-bundled-all": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-electron": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Sky",
	},

	"debug-electron-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Electron",

		Transport: "ElectronIPC",

		Workbench: "Bundled",
	},

	"debug-embedded": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-headless": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Node",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"debug-ipc": {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-minimal": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Embedded",
	},

	"debug-mountain": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"debug-remote": {
		Compile: ["Static"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "RemoteWeb",
	},

	"debug-server": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"debug-sessions-bundled": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Browser",

		Transport: "None",

		Workbench: "Bundled",
	},

	"debug-sidecar": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"debug-sky": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Sky",
	},

	"debug-static": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"debug-vine-grpc": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPC",

		Workbench: "Static",
	},

	"debug-vine-grpc-web": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "VineGRPCWeb",

		Workbench: "Static",
	},

	"debug-workbench-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"debug-worker": {
		Compile: ["Static"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"oxc-bundle": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	production: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"production-bundled": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	"production-embedded": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"production-headless": {
		Compile: ["ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Node",

		Transport: "WebSocketDirect",

		Workbench: "None",
	},

	"production-ipc": {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"production-minimal": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"production-remote": {
		Compile: ["Static"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "RemoteWeb",
	},

	"production-server": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"production-sidecar": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"production-sky": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Sky",
	},

	"production-worker": {
		Compile: ["Static", "ExtensionHostWorker"],

		ExtensionHost: "WebWorker",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Static",
	},

	release: {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Sky",
	},

	"release-embedded": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"release-ipc": {
		Compile: ["IPC"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"release-minimal": {
		Compile: ["Static"],

		ExtensionHost: "None",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Bundled",
	},

	"release-server": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Tauri",

		Transport: "ServerWS",

		Workbench: "Server",
	},

	"release-sidecar": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriChannel",

		Workbench: "Static",
	},

	"swc-bundle": {
		Compile: ["Static", "ExtensionHost"],

		ExtensionHost: "CocoonNode",

		Shell: "Tauri",

		Transport: "TauriIPC",

		Workbench: "Bundled",
	},

	"web-browser": {
		Compile: ["Server"],

		ExtensionHost: "ServerNode",

		Shell: "Browser",

		Transport: "ServerWS",

		Workbench: "Server",
	},
};

export default Value;
