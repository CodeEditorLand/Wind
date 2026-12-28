/**
 * # Wind/Source/Function/Install/Function/SafeConfiguration.ts: degraded sandbox configuration for a failed preload install.
 *
 * @module Function/Install/Function/SafeConfiguration
 *
 * @see {@link Function/Install/Function/Fallback} Consumer of the safe defaults
 * @category Function
 *
 * ## Contract
 *
 * - `SafeConfiguration() -> ISandboxConfiguration`: returns a fresh configuration whose product identity and degraded user-data paths come from the generated `ProductIdentity` module, with the fields the desktop workbench entry reads while mounting: `product` identity, `nls` (`en`, empty messages), `colorScheme`, `profiles`, `appRoot`, `homeDir`, `logsPath`, `tmpDir`, `userDataDir`, `extensionsPath`, `builtinExtensionsPath`, `userEnv`, `windowId` and `zoomLevel`, plus `platform`/`arch` derived from the webview's navigator (`MacIntel` -> `darwin`, `Win32` -> `win32`, `Linux x86_64` -> `linux`; `arch` is best-effort) so a failed preload does not leave VS Code on Windows conventions on macOS.
 * - `userEnv.PATH` follows the same navigator-derived host OS; all other paths stay POSIX-shaped defaults.
 *
 * ## Limits
 *
 * - Static defaults only: does not fetch `/product.json` or contact Mountain, so native paths and product facts are not the real host values. Used only when `Install` fails, so the workbench can still mount instead of throwing on an undefined `context.resolveConfiguration`.
 */

import type { ISandboxConfiguration } from "./CreateProcess.js";

import {
	ProductApplicationName,
	ProductCommit,
	ProductDataFolderName,
	ProductNameLong,
	ProductNameShort,
	ProductServerApplicationName,
	ProductURLProtocol,
	ProductVersion,
} from "../../Generated/ProductIdentity.js";

import { DetectArch, DetectPlatform } from "./Platform.js";

/** POSIX-shaped degraded user-data root derived from the generated product identity. */
const FallbackUserDataDir = `/tmp${ProductDataFolderName}`;

// Keep the degraded configuration aligned with upstream
// `AbstractNativeEnvironmentService.extensionsPath`, which reads
// `this.args['extensions-dir']` rather than `options.extensionsPath`.
const FallbackExtensionsPath = `${FallbackUserDataDir}/extensions`;

/** One `vscode-userdata` resource descriptor. */
const Resource = (Path: string): { path: string; scheme: string } => ({
	path: Path,

	scheme: "vscode-userdata",
});

/** The default user-data profile descriptor read by `DesktopMain`. */
const DefaultProfile = (): Record<string, unknown> => ({
	agentPluginsHome: Resource("/User/agent-plugins"),

	cacheHome: Resource("/User/caches"),

	extensionsResource: Resource(`${FallbackExtensionsPath}/extensions.json`),

	globalStorageHome: Resource("/User/globalStorage"),

	id: "__default__profile__",

	isDefault: true,

	keybindingsResource: Resource("/User/keybindings.json"),

	languageModelsResource: Resource("/User/chatLanguageModels.json"),

	location: Resource("/User/profiles/__default__profile__"),

	mcpResource: Resource("/User/mcp.json"),

	name: "Default",

	promptsHome: Resource("/User/prompts"),

	settingsResource: Resource("/User/settings.json"),

	snippetsHome: Resource("/User/snippets"),

	tasksResource: Resource("/User/tasks.json"),
});

/** Fresh degraded configuration safe to hand to the workbench entry. */
export default (): ISandboxConfiguration => {
	const Platform = DetectPlatform();

	const IsWindows = Platform === "win32";

	return {
		accessibilitySupport: false,

		appRoot: "/Static/Application/",

		arch: DetectArch(),

		autoDetectColorScheme: false,

		autoDetectHighContrast: true,

		backupPath: undefined,

		builtinExtensionsPath: "/Static/extensions",

		colorScheme: { dark: true, highContrast: false },

		"extensions-dir": FallbackExtensionsPath,

		extensionsPath: FallbackExtensionsPath,

		filesToDiff: undefined,

		filesToMerge: undefined,

		filesToOpenOrCreate: undefined,

		filesToWait: undefined,

		folderUri: undefined,

		fullscreen: false,

		homeDir: "/",

		isInitialStartup: true,

		logLevel: undefined,

		loggers: [],

		logsPath: `${FallbackUserDataDir}/logs`,

		nls: { language: "en", messages: [] },

		os: { release: "24.0.0" },

		perfMarks: [],

		platform: Platform,

		policiesData: undefined,

		product: {
			applicationName: ProductApplicationName,

			commit: ProductCommit,

			dataFolderName: ProductDataFolderName,

			date: new Date().toISOString(),

			nameLong: ProductNameLong,

			nameShort: ProductNameShort,

			serverApplicationName: ProductServerApplicationName,

			urlProtocol: ProductURLProtocol,

			version: ProductVersion,
		},

		profiles: {
			all: [DefaultProfile()],

			home: Resource("/User"),

			profile: DefaultProfile(),
		},

		tmpDir: "/tmp",

		userDataDir: FallbackUserDataDir,

		userEnv: {
			HOME: "/",

			PATH: IsWindows
				? "C:\\Windows\\System32;C:\\Windows\\System32\\WindowsPowerShell\\v1.0;C:\\Windows;C:\\Windows\\System32\\Wbem"
				: "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",

			USER: "user",

			VSCODE_DEV: "true",
		},

		windowId: 1,

		workspace: undefined,

		zoomLevel: 0,
	} as unknown as ISandboxConfiguration & Record<string, unknown>;
};
