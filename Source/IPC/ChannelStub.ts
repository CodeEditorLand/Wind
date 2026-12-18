/**
 * @module Wind/IPC/ChannelStub
 * @description
 * The static stub table for channels the workbench calls that have no
 * Mountain handler: one record per channel id, one member per method the
 * workbench invokes on it. Shapes are chosen so callers do not crash on
 * `undefined` (arrays, tuples, objects and settled Promises where the
 * workbench calls `.map`/`.forEach`/`.then`/destructures directly).
 *
 * One definition, two readers: `Service/TauriMainProcessService.ts` and Sky's
 * `Polyfill/IPC/Renderer/Shim.ts` (the binary-IPC loopback the compiled
 * workbench actually talks to) both import it.
 */

export const StubChannels: Record<string, Record<string, unknown>> = {
	sign: { sign: "", createNewMessage: "", validate: true },

	policy: { serialize: {}, registerPolicyChange: undefined },

	userDataProfiles: {},

	keyboardLayout: {
		getKeyboardLayoutData: {
			keyboardLayoutInfo: {
				model: "pc105",

				layout: "us",

				variant: "",

				options: "",

				rules: "",
			},

			keyboardMapping: {},
		},
	},

	sharedProcess: {},

	utilityProcessWorker: {
		// createWorker must be a settled Promise (not an object wrapping
		// one). The workbench calls .then() directly on the return value;
		// wrapping in { onDidTerminate } made it a non-thenable causing a
		// silent hang in DiskFileSystemProvider, and a never-settling
		// Promise hangs language-detection service init.
		//
		// It resolves with `{ reason }` because every caller does
		// `onDidTerminate.then(({ reason }) => ...)`: a bare `undefined`
		// throws `Cannot destructure property 'reason'` in watcherClient
		// and utilityProcessWorkerWorkbenchService. There is no utility
		// process to exit, so the reason is a normal exit with code 0.
		createWorker: Promise.resolve({ reason: { code: 0 } }),

		disposeWorker: undefined,
	},

	meteredConnection: {},

	webContentExtractor: {},

	browserElements: {},

	NativeMcpDiscoveryHelper: { load: undefined },

	sandboxHelper: {},

	mcpGateway: {},

	browserViewGroup: {
		getBrowserViews: [],
	},

	// Fix: terminals.windows - IExternalTerminalService.getDefaultTerminalForPlatforms()
	externalTerminal: {
		getDefaultTerminalForPlatforms: {
			windows: "cmd.exe",

			linux: "/usr/bin/x-terminal-emulator",

			osx: "Terminal.app",
		},
	},

	// Fix: webview - `IWebviewManagerService` stub. Stock VS Code uses
	// this channel (electron-browser/windowIgnoreMenuShortcutsManager.ts)
	// to disable native menu shortcuts while a webview has focus on
	// macOS / native-titlebar Linux. Tauri's WKWebView has no electron
	// menu to disable, so every call is a no-op.
	webview: {
		setIgnoreMenuShortcuts: undefined,

		setContextMenuVisible: undefined,

		hideReference: undefined,

		showReference: undefined,
	},

	// `watcher` - `IFileWatcherService`. `watch`/`unwatch` route to
	// Mountain's `file:*` arms (the `watcher` → `file` alias in
	// `IPC/ChannelRoute.ts`); only the logging toggle is a no-op.
	watcher: {
		setVerboseLogging: undefined,
	},

	// Fix: urlHandler - `IURLService` stub. `vscode://<path>` deeplink
	// handlers register through this channel; without it any extension
	// that calls `vscode.window.registerUriHandler(...)` would hit
	// `Unknown method` on Cocoon's `MainProcessService.getChannel`. Stub
	// to no-ops for now - `open: false` signals "no handler took the
	// URI", which is the same fall-through the workbench applies in
	// stock VS Code when no extension claims the URI.
	urlHandler: {
		registerHandler: undefined,

		open: false,

		create: undefined,
	},

	// Fix: download - `IDownloadService` stub. Extension gallery's
	// optional download path looks for this channel; in Land we have
	// no remote gallery so the only legitimate caller is a `vsix`
	// install where the stream comes from disk. Returning undefined
	// keeps the workbench's `download(uri).then(local => ...)` chain
	// resolving with no body so the caller surfaces a friendly
	// "download not supported" rather than crashing.
	download: {
		download: undefined,
	},

	// Fix: `IExtensionTipsService` - `exeBasedRecommendations.ts:54` does
	// `this._importantTips = await ...getImportantExecutableBasedTips()` and
	// the next line iterates with `.forEach`. Without a stub the IPC call
	// rejects → `undefined` seeps through → `undefined.forEach` crashes
	// with `undefined is not an object (evaluating 'this._importantTips.forEach')`.
	// Land doesn't host an exe-based recommendation backend, so an empty
	// array is the correct "no recommendations" shape. `configBasedTips`
	// maps to the same service's config-based counterpart - also empty.
	extensionTipsService: {
		getImportantExecutableBasedTips: [],

		getOtherExecutableBasedTips: [],

		getAllWorkSpacesTips: [],

		getConfigBasedTips: [],

		getImportantExecutableBasedTipsForExecutable: [],
	},

	// Fix: `IMcpManagementService` channel - `mcpManagementIpc.ts:167`
	// calls `.then(servers => servers.map(...))` expecting an array. Missing
	// handler → undefined → `.map` crashes with
	// `undefined is not an object (evaluating 'servers.map')`. Empty
	// array = "no MCP servers installed", which matches the absence of a
	// Mountain-side MCP gallery.
	mcpManagement: {
		getInstalled: [],

		install: undefined,

		uninstall: undefined,

		getGalleryServers: [],

		getLatest: undefined,
	},

	mcpWorkbenchManagement: {
		getInstalled: [],

		getLocalServers: [],

		install: undefined,

		uninstall: undefined,
	},

	// Fix: `IUserDataSyncService._getInitialData` returns a 3-tuple
	// `[status, conflicts, lastSyncTime]` that `userDataSyncServiceIpc.ts:165`
	// destructures. Channel name is `userDataSync` (registered in
	// `workbench/services/userDataSync/electron-browser/userDataSyncService.ts:13`),
	// not `userDataSyncService`. Return Uninitialised / no conflicts / never
	// synced so the workbench treats sync as disabled.
	userDataSync: {
		_getInitialData: [0, [], null],

		accept: undefined,

		resolveContent: null,

		replace: undefined,

		reset: undefined,

		stop: undefined,

		pull: undefined,

		hasPreviouslySynced: false,

		hasLocalData: false,

		turnOn: undefined,

		turnOff: undefined,
	},

	// `IUserDataSyncAccountService._getInitialData` returns the account or
	// `undefined` when no account is signed in. Channel name is
	// `userDataSyncAccount` - matches `userDataSyncIpc.ts:51` callsite.
	userDataSyncAccount: {
		_getInitialData: undefined,

		getAccount: undefined,
	},

	userDataSyncStoreManagement: {
		_getInitialData: null,
	},

	userDataAutoSync: {
		triggerSync: undefined,

		turnOn: undefined,

		turnOff: undefined,
	},

	// Fix: `languageDetectionWorkerService` - iterates
	// `fileExtensions.extensions` and crashes when the IPC returns
	// undefined. Empty result = "language detection disabled",
	// matching the absence of the ML detector in Land.
	languageDetection: {
		detectLanguage: null,

		provideLanguageDetectionHints: { fileExtensions: { extensions: [] } },
	},

	// Fix: `telemetryAppender` channel - stock VS Code's
	// TelemetryChannelAppender posts every single event through the
	// shared-process `telemetryAppender` IPC channel. Land has no
	// shared process and no telemetry backend, so every call falls
	// through to `InvokeMountain("undefined:log")`. Observed at 155
	// calls per boot in `channel-stub` tag output - by far the hottest
	// miss. Stub with the expected `log`/`flush` no-ops so the
	// appender short-circuits in the stub path instead of chewing
	// a Tauri round-trip each time.
	telemetryAppender: {
		log: undefined,

		flush: undefined,
	},

	// Fix: `mcpGalleryManifest` channel - MCP extension marketplace
	// manifest bootstrap. `channel-stub` tag surfaced this as the sole
	// remaining `miss` per session. The workbench calls
	// `setMcpGalleryManifest({...})` once at boot to seed the MCP
	// gallery state; a no-op stub is sufficient until Land has an MCP
	// registry of its own to wire in.
	mcpGalleryManifest: {
		setMcpGalleryManifest: undefined,
	},

	// extensionGalleryManifest: workbench seeds gallery metadata via
	// `setExtensionGalleryManifest({...})` at boot. The entry was once
	// stubbed as `{}` before the key was named explicitly; the named
	// stub below is the shape the channel map expects.
	extensionGalleryManifest: {
		setExtensionGalleryManifest: undefined,
	},

	// Fix: `languageDetectionWorkerServiceImpl.resolveWorkspaceLanguageIds`
	// calls `_diagnosticsService.getWorkspaceFileExtensions(workspace)`
	// synchronously inside a `for (const ext of fileExtensions.extensions)`
	// loop. Stock VS Code wires `IDiagnosticsService` to the shared-process
	// `diagnostics` channel; Land has no shared process, so the call
	// returns `undefined` and the loop throws `TypeError: undefined is
	// not an object (evaluating 'fileExtensions.extensions')`. Stub the
	// channel with an empty-extensions shape so language detection just
	// contributes no workspace-derived biases and continues.
	diagnostics: {
		getWorkspaceFileExtensions: { extensions: [] },

		getDiagnostics: [],

		getSystemInfo: {},

		getPerformanceInfo: {},

		reportWorkspaceStats: {
			configFiles: [],

			fileTypes: [],

			launchConfigFiles: [],
		},
	},

	// --- Batch 6: medium-priority channels stock VS Code exposes via the
	// shared/main process that Land doesn't have. Shapes track the matching
	// `I*Service` interface under VS Code's `vs/platform/**/common/*.ts`.
	test: {
		getResults: [],

		addResult: undefined,

		clearResults: undefined,
	},

	profileStorageListener: {
		onDidChange: undefined,
	},

	checksum: {
		checksum: "",
	},

	languagePacks: {
		getAvailableLanguages: [],

		getInstalledLanguages: [],

		getBuiltInExtensionTranslationsUri: undefined,
	},

	userDataSyncUtil: {
		resolveDefaultIgnoredSettings: [],

		resolveUserKeybindings: {},

		resolveFormattingOptions: {
			eol: "\n",

			insertSpaces: true,

			tabSize: 4,
		},
	},

	userDataSyncMachines: {
		getMachines: [],

		addCurrentMachine: undefined,

		removeCurrentMachine: undefined,

		renameMachine: undefined,

		setEnablements: undefined,
	},

	IUserDataSyncResourceProviderService: {
		getRemoteSyncedProfiles: [],

		getLocalSyncedProfiles: [],

		getRemoteSyncResourceHandles: [],

		getLocalSyncResourceHandles: [],

		getAssociatedResources: [],

		getMachineId: undefined,

		getLocalSyncedMachines: [],

		resolveContent: null,
	},

	customEndpointTelemetry: {
		publicLog: undefined,

		publicLogError: undefined,
	},

	process: {
		createTunnel: { id: "" },

		startTunnel: {},

		setAddress: undefined,

		setTunnelInUse: undefined,

		destroyTunnel: undefined,
	},

	remoteTunnel: {
		getTunnelStatus: { type: "disconnected" },

		getMode: { active: false },

		initialize: { type: "disconnected" },

		startTunnel: { type: "disconnected" },

		stopTunnel: undefined,

		getTunnelName: null,

		getAccount: null,

		getSessionToken: null,
	},

	sharedWebContentExtractor: {
		readImage: undefined,
	},

	playwright: {
		__initialize: undefined,

		click: undefined,

		hover: undefined,

		drag: undefined,

		fill: undefined,

		select: undefined,

		screenshot: null,

		snapshot: null,

		evaluate: null,
	},

	v8InspectProfiling: {
		startProfiling: "",

		stopProfiling: {
			nodes: [],

			samples: [],

			timeDeltas: [],

			startTime: 0,

			endTime: 0,
		},
	},
};

export default StubChannels;
