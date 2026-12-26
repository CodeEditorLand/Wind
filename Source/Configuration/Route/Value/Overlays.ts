/** Every existing flavor overlay, preserved with its tier/`ProductFlavor` delta. */

import type MappingRow from "../Contract/MappingRow.js";

const Value: Readonly<Record<string, MappingRow>> = {

	Bundled: { Flavor: ["Bundled"], Tiers: { Shim: "None" } },

	Diagnostics: { Flavor: ["Diagnostics"] },

	Extensions: { Flavor: ["Extensions"] },

	Full: {
		Flavor: ["Full"],

		ProductFlavor: "IFTNMMMMMM",

		Tiers: { IPC: "NodeDeferred" },
	},

	Node: { Flavor: ["Node"] },

	NodeFirst: {
		Flavor: ["NodeFirst"],

		ProductFlavor: "INTNNNNNNN",

		Tiers: { IPC: "Node" },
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

		Tiers: { IPC: "Mountain" },
	},

	Shim: {
		Flavor: ["Shim"],

		ProductFlavor: "IWTNMMMMMMS",

		Tiers: { Shim: "Proxy" },
	},

	Telemetry: { Flavor: ["Telemetry"] },
};

export default Value;
