/**
 * Route id each non-debug-mountain build profile resolves to (Maintain
 * `Build::Route` / `Build-Matrix-Routes` mapping). `ResolveRoute` uses it for
 * the route `Name` when the profile is selected without an explicit
 * `LandRoute`, so Wind reports the same route id as Maintain/Water for every
 * variant profile.
 */

const Value: Readonly<Record<string, string>> = {

	"debug-electron": "R7",

	"debug-electron-bundled": "R7",

	"debug-embedded": "R30",

	"debug-headless": "R33",

	"debug-ipc": "R5",

	"debug-minimal": "R31",

	"debug-remote": "R12",

	"debug-server": "R2",

	"debug-static": "R4",

	"debug-vine-grpc": "R3",

	"debug-vine-grpc-web": "R3",

	"debug-worker": "R10",

	"production-embedded": "R30",

	"production-headless": "R33",

	"production-ipc": "R5",

	"production-minimal": "R31",

	"production-remote": "R12",

	"production-server": "R2",

	"production-sidecar": "R3",

	"production-worker": "R10",

	"release-embedded": "R30",

	"release-ipc": "R5",

	"release-minimal": "R31",

	"release-server": "R2",

	"release-sidecar": "R3",
};

export default Value;
