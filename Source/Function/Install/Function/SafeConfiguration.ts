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
 * - `SafeConfiguration() -> ISandboxConfiguration`: returns a fresh configuration whose product identity and degraded user-data paths come from the generated `ProductIdentity` module and the generated `EnvironmentDescriptor` projection (`CreateDegradedEnvironmentDescriptor(ProductDataFolderName)`), with the fields the desktop workbench entry reads while mounting: `product` identity, `nls` (`en`, empty messages), `colorScheme`, `profiles`, `appRoot`, `homeDir`, `logsPath`, `tmpDir`, `userDataDir`, `extensionsPath`, `builtinExtensionsPath`, `userEnv`, `windowId` and `zoomLevel`, plus `platform`/`arch` derived from the webview's navigator (`MacIntel` -> `darwin`, `Win32` -> `win32`, `Linux x86_64` -> `linux`; `arch` is best-effort) so a failed preload does not leave VS Code on Windows conventions on macOS.
 * - `profiles` (default profile identity, `settingsResource`, `location`, `mcpResource`, `extensionsResource`, `home` and the rest) is derived by the generated `EnvironmentProfilesOf` from the degraded descriptor paths, the same projection `ResolveConfiguration` uses for the host descriptor; no `/User/...` placeholder is hand-written here.
 * - `userEnv.PATH` follows the same navigator-derived host OS; all other paths stay POSIX-shaped defaults.
 *
 * ## Limits
 *
 * - Static defaults only: does not fetch `/product.json` or contact Mountain, so native paths and product facts are not the real host values. Used only when `Install` fails, so the workbench can still mount instead of throwing on an undefined `context.resolveConfiguration`.
 * - Has no Lodge or `--extensions-dir` input; the degraded extensions root is `<degraded userDataDir>/extensions` until Mountain answers.
 */

import {
	CreateDegradedEnvironmentDescriptor,
	EnvironmentProfilesOf,
} from "@codeeditorland/common/Generated/EnvironmentDescriptor.js";

import {
	ProductApplicationName,
	ProductCommit,
	ProductDataFolderName,
	ProductNameLong,
	ProductNameShort,
	ProductServerApplicationName,
	ProductURLProtocol,
	ProductVersion,
} from "@codeeditorland/common/Generated/ProductIdentity/Constants.js";

import {
	FormatUTCMillis,
	SystemClock,
} from "@codeeditorland/common/Target/Function/Clock.js";

import type { ISandboxConfiguration } from "./CreateProcess.js";

import { DetectArch, DetectPlatform } from "./Platform.js";

/** Fresh degraded configuration safe to hand to the workbench entry. */
export default (): ISandboxConfiguration => {
	const Platform = DetectPlatform();

	const IsWindows = Platform === "win32";

	const Descriptor = CreateDegradedEnvironmentDescriptor(
		ProductDataFolderName,
	);

	return {
		accessibilitySupport: false,

		appRoot: "/Static/Application/",

		arch: DetectArch(),

		autoDetectColorScheme: false,

		autoDetectHighContrast: true,

		backupPath: undefined,

		builtinExtensionsPath: "/Static/extensions",

		colorScheme: { dark: true, highContrast: false },

		"extensions-dir": Descriptor.extensionsPath,

		extensionsPath: Descriptor.extensionsPath,

		filesToDiff: undefined,

		filesToMerge: undefined,

		filesToOpenOrCreate: undefined,

		filesToWait: undefined,

		folderUri: undefined,

		fullscreen: false,

		homeDir: Descriptor.homeDir,

		isInitialStartup: true,

		logLevel: undefined,

		loggers: [],

		logsPath: Descriptor.logsPath,

		nls: { language: "en", messages: [] },

		os: { release: "24.0.0" },

		perfMarks: [],

		platform: Platform,

		policiesData: undefined,

		product: {
			applicationName: ProductApplicationName,

			commit: ProductCommit,

			dataFolderName: ProductDataFolderName,

			date: FormatUTCMillis(SystemClock.WallMillis()),

			nameLong: ProductNameLong,

			nameShort: ProductNameShort,

			serverApplicationName: ProductServerApplicationName,

			urlProtocol: ProductURLProtocol,

			version: ProductVersion,
		},

		profiles: EnvironmentProfilesOf(Descriptor, Descriptor.extensionsPath),

		tmpDir: Descriptor.tmpDir,

		userDataDir: Descriptor.userDataDir,

		userEnv: {
			HOME: Descriptor.homeDir,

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
