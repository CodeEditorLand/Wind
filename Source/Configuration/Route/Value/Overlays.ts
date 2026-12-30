/** Every existing flavor overlay, preserved with its tier/`ProductFlavor` delta. */

import type MappingRow from "../Contract/MappingRow.js";

const Value: Readonly<Record<string, MappingRow>> = {
	Bundled: { Flavor: ["Bundled"], Tiers: { Shim: "None" } },

	Diagnostics: { Flavor: ["Diagnostics"] },

	Extensions: { Flavor: ["Extensions"] },

	Full: {
		Flavor: ["Full"],

		ProductFlavor: "IFTNMMMMMM",

		Tiers: {
			Auth: "Mountain",

			Debug: "Mountain",

			Encryption: "Mountain",

			IPC: "NodeDeferred",

			LanguageFeatures: "Mountain",

			Model: "Mountain",

			NativeHost: "Mountain",

			OutputChannel: "Mountain",

			SCM: "Mountain",

			Search: "Mountain",

			Storage: "Mountain",

			Tasks: "Node",

			Terminal: "Mountain",

			TreeView: "Mountain",

			WebSocket: "Mist",
		},
	},

	Node: { Flavor: ["Node"] },

	NodeFirst: {
		Flavor: ["NodeFirst"],

		ProductFlavor: "INTNNNNNNN",

		Tiers: {
			// Auth is served natively by Mountain (Authentication::Trait); Cocoon
			// has no auth route, so keep Auth on Mountain (matches `.env.Land.NodeFirst`).
			Auth: "Mountain",

			Debug: "Node",

			Encryption: "Node",

			IPC: "Node",

			LanguageFeatures: "Node",

			Model: "Node",

			// Cocoon is headless and answers null for native capabilities; keep
			// nativeHost on Mountain (matches `.env.Land.NodeFirst`).
			NativeHost: "Mountain",

			OutputChannel: "Node",

			SCM: "Node",

			Search: "Node",

			Storage: "Node",

			Tasks: "Node",

			Terminal: "Node",

			TreeView: "Node",

			WebSocket: "Disabled",
		},
	},

	PostHog: { Flavor: ["PostHog"] },

	Production: { Flavor: ["Production"], Tiers: { IPC: "Mountain" } },

	"Production.Bundled": { Flavor: ["Production.Bundled"] },

	"Production.Diagnostics": { Flavor: ["Production.Diagnostics"] },

	"Production.Extensions": { Flavor: ["Production.Extensions"] },

	"Production.Node": { Flavor: ["Production.Node"] },

	"Production.Shim": {
		Flavor: ["Production.Shim"],

		Tiers: { Shim: "Proxy" },
	},

	"Production.Telemetry": { Flavor: ["Production.Telemetry"] },

	RustOnly: {
		Flavor: ["RustOnly"],

		ProductFlavor: "IWTAMMMMMM",

		// Every routable subsystem stays on Mountain: no Node/Cocoon fallback
		// (matches `.env.Land.RustOnly`; `Tasks` defaults to `Node` in the
		// generated Tier table, so it must be listed explicitly; `Auth` defaults
		// to `Mountain`).
		Tiers: {
			Auth: "Mountain",

			Debug: "Mountain",

			Encryption: "Mountain",

			IPC: "Mountain",

			LanguageFeatures: "Mountain",

			Model: "Mountain",

			NativeHost: "Mountain",

			OutputChannel: "Mountain",

			SCM: "Mountain",

			Search: "Mountain",

			Storage: "Mountain",

			Tasks: "Mountain",

			Terminal: "Mountain",

			TreeView: "Mountain",

			WebSocket: "Disabled",
		},
	},

	Shim: {
		Flavor: ["Shim"],

		ProductFlavor: "IWTNMMMMMMS",

		Tiers: { Shim: "Proxy" },
	},

	Telemetry: { Flavor: ["Telemetry"] },
};

export default Value;
