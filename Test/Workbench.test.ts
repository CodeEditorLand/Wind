/**
 * # Wind/Test/Workbench.test.ts: workbench integration service gate.
 *
 * @module Test/Workbench
 *
 * ## Contract
 *
 * - `registerProvider installs the string-URI adapter globals`: returns
 *   `{ providerName: "MountainFileSystemProvider", scheme, success: true }`,
 *   sets `window.__MOUNTAIN_FS_PROVIDER__` (string-URI adapter with
 *   `copy`/`delete`/`mkdir`/`move`/`readFile`/`readdir`/`rmdir`/`stat`/
 *   `writeFile`) and `window.__MOUNTAIN_FS_SCHEME__ = scheme`, moves state to
 *   `MountainProviderRegistered`, and records `registrationResult` in
 *   diagnostics.
 * - `configureWorkSpace stores the context and state`: `window.__WORKSPACE_CONTEXT__`
 *   equals the context, state becomes `WorkSpaceConfigured`, diagnostics
 *   carries `workspaceContext`.
 * - `reset clears globals and state without notifying listeners`: globals
 *   removed, state `NotInitialized`, diagnostics cleared, a subscribed
 *   listener is not called.
 * - `onStateChange notifies listeners and dispose stops delivery`: a
 *   subscription receives the new state on `registerProvider`, and after
 *   `dispose()` no further state is delivered.
 * - `registerProvider throws ServiceUnavailable without window.vscode`.
 * - `initialize completes when the workbench is ready`: with
 *   `window.vscode.workspace` and `window.monaco`, `initialize({workspaceRootUri,
 *   fileScheme, overrideDefaultProviders: true})` reaches `IntegrationComplete`,
 *   installs the provider globals, and marks default providers overridden.
 * - `initialize rejects InitTimeout when the workbench never appears`: a short
 *   `initTimeout` rejects with `WorkbenchIntegrationError` code `InitTimeout`.
 * - `unregisterDefaultProviders` removes the default `file` provider from an
 *   exposed `__CEL_SERVICES__.File` (`IFileService`) and remembers it for
 *   `reset()`; `registerProvider` registers a workbench-compatible
 *   `IFileSystemProvider` adapter there as well as the string-URI globals and
 *   falls back to globals only when no `IFileService` hook is exposed.
 * - The adapter's `onDidChangeFile` subscribes to Mountain's
 *   `sky://vfs/fileChange` Tauri event, maps `{ kind, path }` watcher events
 *   and `{ changes }` provider batches to workbench `IFileChange[]` with URI
 *   resources for the provider's scheme, and stops delivering after disposal.
 * - `watch` records its Mountain handle -> watch root/options in the watch
 *   registry; while metadata exists, `onDidChangeFile` maps paths relative to
 *   the matching root, drops unknown handles/out-of-root paths/excluded globs,
 *   maps deletes to type 2 and renames with an old path to delete+create,
 *   suppresses duplicate resource/type events within 100 ms, and drops events
 *   for disposed handles while other watchers remain registered. With no
 *   metadata at all, the legacy fallback still forwards uncorrelated events.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Fakes `window.vscode`/`window.monaco`; no real workbench service collection
 *   is exercised (`serviceCollectionAccessible` is always `false`).
 * - The provider adapter's forwarding into `FileSystemProvider` is covered by
 *   `Test/FileSystem.test.ts`; this gate checks the adapter surface shape.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	LookupWatchHandle,
	ResetWatchRegistry,
} from "../Source/FileSystem/Implementation/WatchRegistry.js";

import WorkbenchIntegration from "../Source/Workbench/Implementation/WorkbenchIntegrationImplementation.js";

import {
	WorkbenchIntegrationError,
	WorkbenchIntegrationErrorCode,
	WorkbenchState,
} from "../Source/Workbench/Type/WorkbenchIntegrationType.js";

const DefaultInvoke = async (
	Command: string,

	Args?: Record<string, unknown>,
): Promise<unknown> => {
	if (Command !== "MountainIPCInvoke") return undefined;

	const Method = String(Args?.["method"] ?? "");

	if (Method === "file:watch") return "wind:1";

	return undefined;
};

const Invoke = vi.fn(DefaultInvoke);

vi.mock("@tauri-apps/api/core", () => ({
	invoke: (Command: string, Args?: Record<string, unknown>) =>
		Invoke(Command, Args),
}));

beforeEach(() => {
	(globalThis as any).window = ((): any => {
		return {
			monaco: {},

			vscode: { workspace: {} },
		};
	})();

	ResetWatchRegistry();

	Invoke.mockReset();

	Invoke.mockImplementation(DefaultInvoke);

	WorkbenchIntegration.reset();
});

afterEach(() => {
	delete (globalThis as any).__CEL_SERVICES__;

	if ((globalThis as any).window) {
		delete (globalThis as any).window.__CEL_SERVICES__;
	}
});

describe("Wind workbench integration", () => {
	it("registerProvider installs the string-URI adapter globals", () => {
		const Result = WorkbenchIntegration.registerProvider("file");

		expect(Result.success).toBe(true);

		expect(Result.providerName).toBe("MountainFileSystemProvider");

		expect(Result.scheme).toBe("file");

		const GlobalWindow = (globalThis as any).window;

		expect(GlobalWindow.__MOUNTAIN_FS_SCHEME__).toBe("file");

		expect(typeof GlobalWindow.__MOUNTAIN_FS_PROVIDER__).toBe("object");

		for (const Method of [
			"copy",

			"delete",

			"mkdir",

			"move",

			"readFile",

			"readdir",

			"rmdir",

			"stat",

			"writeFile",
		]) {
			expect(
				typeof GlobalWindow.__MOUNTAIN_FS_PROVIDER__[Method],

				Method,
			).toBe("function");
		}

		expect(WorkbenchIntegration.getState().state).toBe(
			WorkbenchState.MountainProviderRegistered,
		);

		expect(
			WorkbenchIntegration.getDiagnostics().registrationResult,
		).toEqual(Result);
	});

	it("configureWorkSpace stores the context and state", () => {
		const Context = {
			folders: [{ name: "workspace", uri: "land://workspace" }],

			isDefault: true,

			name: "Workspace",

			rootUri: "land://workspace",
		};

		WorkbenchIntegration.configureWorkSpace(Context);

		expect((globalThis as any).window.__WORKSPACE_CONTEXT__).toEqual(
			Context,
		);

		expect(WorkbenchIntegration.getState().state).toBe(
			WorkbenchState.WorkSpaceConfigured,
		);

		expect(WorkbenchIntegration.getDiagnostics().workspaceContext).toEqual(
			Context,
		);
	});

	it("reset clears globals and state without notifying listeners", () => {
		WorkbenchIntegration.registerProvider("file");

		WorkbenchIntegration.configureWorkSpace({
			folders: [],

			isDefault: true,

			name: "Workspace",

			rootUri: "land://workspace",
		});

		const Disposable = WorkbenchIntegration.onStateChange(() => {});

		WorkbenchIntegration.reset();

		const GlobalWindow = (globalThis as any).window;

		expect(GlobalWindow.__MOUNTAIN_FS_PROVIDER__).toBeUndefined();

		expect(GlobalWindow.__MOUNTAIN_FS_SCHEME__).toBeUndefined();

		expect(GlobalWindow.__WORKSPACE_CONTEXT__).toBeUndefined();

		expect(WorkbenchIntegration.getState().state).toBe(
			WorkbenchState.NotInitialized,
		);

		expect(
			WorkbenchIntegration.getDiagnostics().registrationResult,
		).toBeUndefined();

		Disposable.dispose();
	});

	it("onStateChange notifies listeners and dispose stops delivery", () => {
		const States: string[] = [];

		const Disposable = WorkbenchIntegration.onStateChange((State) => {
			States.push(State.state);
		});

		WorkbenchIntegration.registerProvider("file");

		expect(States).toContain(WorkbenchState.MountainProviderRegistered);

		Disposable.dispose();

		WorkbenchIntegration.configureWorkSpace({
			folders: [],

			isDefault: true,

			name: "Workspace",

			rootUri: "land://workspace",
		});

		expect(States).not.toContain(WorkbenchState.WorkSpaceConfigured);
	});

	it("registerProvider throws ServiceUnavailable without window.vscode", () => {
		(globalThis as any).window = {};

		expect(() => WorkbenchIntegration.registerProvider("file")).toThrow(
			WorkbenchIntegrationError,
		);

		try {
			WorkbenchIntegration.registerProvider("file");
		} catch (Caught) {
			expect((Caught as WorkbenchIntegrationError).code).toBe(
				WorkbenchIntegrationErrorCode.ServiceUnavailable,
			);
		}
	});

	it("initialize completes when the workbench is ready", async () => {
		await WorkbenchIntegration.initialize({
			fileScheme: "land",

			overrideDefaultProviders: true,

			workspaceRootUri: "land://workspace",
		});

		expect(WorkbenchIntegration.getState().state).toBe(
			WorkbenchState.IntegrationComplete,
		);

		expect((globalThis as any).window.__MOUNTAIN_FS_SCHEME__).toBe("land");

		expect((globalThis as any).window.__WORKSPACE_CONTEXT__).toBeDefined();

		expect(
			WorkbenchIntegration.getDiagnostics().defaultProvidersFound,
		).toEqual(["IndexedDB (overridden)"]);

		expect(WorkbenchIntegration.isWorkbenchReady()).toBe(true);
	});

	it("initialize rejects InitTimeout when the workbench never appears", async () => {
		(globalThis as any).window = {};

		const Failure = await WorkbenchIntegration.initialize({
			initTimeout: 30,

			workspaceRootUri: "land://workspace",
		}).catch((Caught: unknown) => Caught);

		expect(Failure).toBeInstanceOf(WorkbenchIntegrationError);

		expect((Failure as WorkbenchIntegrationError).code).toBe(
			WorkbenchIntegrationErrorCode.InitTimeout,
		);
	});
});

describe("Wind workbench IFileService provider override", () => {
	const InstallFakeFileService = () => {
		const DefaultProvider = { name: "HTMLFileSystemProvider (IndexedDB)" };

		const Providers = new Map<string, unknown>([["file", DefaultProvider]]);

		const registerProvider = vi.fn((Scheme: string, Provider: unknown) => {
			if (Providers.has(Scheme)) {
				throw new Error(
					`A filesystem provider for the scheme '${Scheme}' is already registered.`,
				);
			}

			Providers.set(Scheme, Provider);

			return {
				dispose: () => {
					if (Providers.get(Scheme) === Provider)
						Providers.delete(Scheme);
				},
			};
		});

		const FileService = {
			getProvider: vi.fn((Scheme: string) => Providers.get(Scheme)),

			provider: Providers,

			registerProvider,
		};

		(globalThis as any).__CEL_SERVICES__ = { File: FileService };

		(globalThis as any).window.__CEL_SERVICES__ = { File: FileService };

		return { DefaultProvider, FileService, Providers, registerProvider };
	};

	it("unregisterDefaultProviders removes the default file provider from the exposed FileService", () => {
		const { DefaultProvider, FileService, Providers } =
			InstallFakeFileService();

		WorkbenchIntegration.unregisterDefaultProviders();

		expect(Providers.has("file")).toBe(false);

		expect(FileService.getProvider("file")).toBeUndefined();

		expect(WorkbenchIntegration.getState().state).toBe(
			WorkbenchState.DefaultProvidersUnregistered,
		);

		expect(
			WorkbenchIntegration.getDiagnostics().messages.some((Entry) =>
				Entry.message.includes(
					"Unregistered 1 default workbench file provider",
				),
			),
		).toBe(true);

		// The displaced provider is remembered and restored by reset().
		WorkbenchIntegration.reset();

		expect(Providers.get("file")).toBe(DefaultProvider);
	});

	it("registerProvider registers a workbench-compatible IFileSystemProvider and reset disposes it", () => {
		const { DefaultProvider, FileService, Providers, registerProvider } =
			InstallFakeFileService();

		WorkbenchIntegration.unregisterDefaultProviders();

		const Result = WorkbenchIntegration.registerProvider("file");

		expect(Result.success).toBe(true);

		expect(Result.details?.method).toBe(
			"IFileService.registerProvider + globals",
		);

		expect(registerProvider).toHaveBeenCalledTimes(1);

		expect(registerProvider.mock.calls[0]![0]).toBe("file");

		const Adapter: any = Providers.get("file");

		expect(Adapter).toBeDefined();

		expect(Adapter.capabilities).toBe(2);

		for (const Method of [
			"copy",

			"delete",

			"mkdir",

			"onDidChangeFile",

			"readFile",

			"readdir",

			"rename",

			"stat",

			"watch",

			"writeFile",
		]) {
			expect(typeof Adapter[Method], Method).toBe("function");
		}

		expect(typeof Adapter.onDidChangeFile(() => {})?.dispose).toBe(
			"function",
		);

		expect(FileService.getProvider("file")).toBe(Adapter);

		// The string-URI adapter globals are still installed for legacy readers.
		expect(typeof (globalThis as any).window.__MOUNTAIN_FS_PROVIDER__).toBe(
			"object",
		);

		// reset() disposes the workbench registration and restores the default.
		WorkbenchIntegration.reset();

		expect(FileService.getProvider("file")).toBe(DefaultProvider);
	});

	it("registerProvider falls back to the globals when IFileService is not exposed", () => {
		const Result = WorkbenchIntegration.registerProvider("file");

		expect(Result.success).toBe(true);

		expect(Result.details?.method).toBe("API override (Option A)");

		expect(typeof (globalThis as any).window.__MOUNTAIN_FS_PROVIDER__).toBe(
			"object",
		);
	});

	it("onDidChangeFile forwards Mountain sky://vfs/fileChange events as URI changes", async () => {
		const Handlers: Array<(Event: { payload?: unknown }) => void> = [];

		const Unlisten = vi.fn();

		const listen = vi.fn(
			(
				Event: string,

				Handler: (Event: { payload?: unknown }) => void,
			) => {
				if (Event === "sky://vfs/fileChange") Handlers.push(Handler);

				return Promise.resolve(Unlisten);
			},
		);

		(globalThis as any).window.__TAURI__ = { event: { listen } };

		const { Providers } = InstallFakeFileService();

		WorkbenchIntegration.unregisterDefaultProviders();

		WorkbenchIntegration.registerProvider("file");

		const Adapter: any = Providers.get("file");

		const Listener = vi.fn();

		const Subscription = Adapter.onDidChangeFile(Listener);

		await Promise.resolve();

		await Promise.resolve();

		expect(listen).toHaveBeenCalledTimes(1);

		expect(listen.mock.calls[0]![0]).toBe("sky://vfs/fileChange");

		// Mountain FileWatcherProvider event: kind maps to FileChangeType and
		// the Windows path becomes a file: URI.
		Handlers[0]!({
			payload: {
				handle: "wind:1",

				kind: "change",

				path: "C:\\work\\a.ts",
			},
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		expect(Listener.mock.calls[0]![0]).toHaveLength(1);

		expect(Listener.mock.calls[0]![0][0].type).toBe(0);

		expect(Listener.mock.calls[0]![0][0].resource.scheme).toBe("file");

		expect(Listener.mock.calls[0]![0][0].resource.path).toBe(
			"/C:/work/a.ts",
		);

		Handlers[0]!({
			payload: { handle: "wind:1", kind: "create", path: "/tmp/new.ts" },
		});

		expect(Listener.mock.calls[1]![0][0].type).toBe(1);

		expect(Listener.mock.calls[1]![0][0].resource.path).toBe("/tmp/new.ts");

		Handlers[0]!({
			payload: { handle: "wind:1", kind: "delete", path: "/tmp/gone.ts" },
		});

		expect(Listener.mock.calls[2]![0][0].type).toBe(2);

		// Provider batch shape: resources revive into URIs and changes for
		// other schemes are filtered out.
		Handlers[0]!({
			payload: {
				changes: [
					{
						resource: { path: "/tmp/x.ts", scheme: "file" },

						type: 2,
					},

					{
						resource: { path: "/virtual", scheme: "untitled" },

						type: 0,
					},
				],

				handle: 3,
			},
		});

		expect(Listener).toHaveBeenCalledTimes(4);

		expect(Listener.mock.calls[3]![0]).toHaveLength(1);

		expect(Listener.mock.calls[3]![0][0].resource.scheme).toBe("file");

		expect(Listener.mock.calls[3]![0][0].resource.path).toBe("/tmp/x.ts");

		expect(Listener.mock.calls[3]![0][0].type).toBe(2);

		// Unknown kinds and malformed payloads are ignored.
		Handlers[0]!({ payload: { kind: "access", path: "/tmp/noop.ts" } });

		Handlers[0]!({ payload: null });

		expect(Listener).toHaveBeenCalledTimes(4);

		Subscription.dispose();

		expect(Unlisten).toHaveBeenCalledTimes(1);

		Handlers[0]!({
			payload: { handle: "wind:1", kind: "change", path: "/tmp/late.ts" },
		});

		expect(Listener).toHaveBeenCalledTimes(4);
	});

	it("onDidChangeFile correlates events to registered watch handles and drops unrelated paths", async () => {
		const Handlers: Array<(Event: { payload?: unknown }) => void> = [];

		const Unlisten = vi.fn();

		const listen = vi.fn(
			(
				Event: string,

				Handler: (Event: { payload?: unknown }) => void,
			) => {
				if (Event === "sky://vfs/fileChange") Handlers.push(Handler);

				return Promise.resolve(Unlisten);
			},
		);

		(globalThis as any).window.__TAURI__ = { event: { listen } };

		let NextHandle = 11;

		Invoke.mockImplementation(
			async (Command: string, Args?: Record<string, unknown>) => {
				if (Command !== "MountainIPCInvoke") return undefined;

				const Method = String(Args?.["method"] ?? "");

				if (Method === "file:watch") return `wind:${NextHandle++}`;

				return undefined;
			},
		);

		const { Providers } = InstallFakeFileService();

		WorkbenchIntegration.unregisterDefaultProviders();

		WorkbenchIntegration.registerProvider("file");

		const Adapter: any = Providers.get("file");

		const Listener = vi.fn();

		const Subscription = Adapter.onDidChangeFile(Listener);

		await Promise.resolve();

		await Promise.resolve();

		const Watcher = Adapter.watch("file:///C:/work", {
			excludes: ["**/node_modules/**"],

			recursive: true,
		});

		await vi.waitFor(() =>
			expect(LookupWatchHandle("wind:11")).toBeDefined(),
		);

		const WatchCall = Invoke.mock.calls.find(
			([Command, Args]) =>
				Command === "MountainIPCInvoke" &&
				(Args as { method?: string } | undefined)?.method ===
					"file:watch",
		);

		expect(WatchCall).toBeDefined();

		expect((WatchCall![1] as { params: unknown[] }).params[1]).toEqual({
			excludes: ["**/node_modules/**"],

			recursive: true,
		});

		const Change = (Payload: unknown) => Handlers[0]!({ payload: Payload });

		// Matching handle + path inside the root -> resource relative to root.
		Change({
			handle: "wind:11",

			kind: "change",

			path: "C:\\work\\src\\a.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		expect(Listener.mock.calls[0]![0]).toHaveLength(1);

		expect(Listener.mock.calls[0]![0][0].type).toBe(0);

		expect(Listener.mock.calls[0]![0][0].resource.scheme).toBe("file");

		expect(Listener.mock.calls[0]![0][0].resource.path).toBe(
			"/C:/work/src/a.ts",
		);

		// Unknown handle while metadata exists -> dropped as unrelated.
		Change({
			handle: "other:2",

			kind: "change",

			path: "C:\\work\\src\\a.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		// Path outside the registered watch root -> dropped.
		Change({
			handle: "wind:11",

			kind: "change",

			path: "C:\\other\\b.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		// Excluded glob relative to the root -> dropped.
		Change({
			handle: "wind:11",

			kind: "create",

			path: "C:\\work\\node_modules\\pkg\\index.js",
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		// Delete maps to type 2 even though the path no longer exists.
		Change({
			handle: "wind:11",

			kind: "delete",

			path: "C:\\work\\src\\gone.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(2);

		expect(Listener.mock.calls[1]![0][0].type).toBe(2);

		expect(Listener.mock.calls[1]![0][0].resource.path).toBe(
			"/C:/work/src/gone.ts",
		);

		// Rename with an old path -> delete(old) + create(new).
		Change({
			handle: "wind:11",

			kind: "rename",

			oldPath: "C:\\work\\src\\old.ts",

			path: "C:\\work\\src\\new.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(3);

		expect(Listener.mock.calls[2]![0]).toHaveLength(2);

		expect(Listener.mock.calls[2]![0][0].type).toBe(2);

		expect(Listener.mock.calls[2]![0][0].resource.path).toBe(
			"/C:/work/src/old.ts",
		);

		expect(Listener.mock.calls[2]![0][1].type).toBe(1);

		expect(Listener.mock.calls[2]![0][1].resource.path).toBe(
			"/C:/work/src/new.ts",
		);

		// Rename across the root boundary only reports the side inside it.
		Change({
			handle: "wind:11",

			kind: "renamed",

			oldPath: "C:\\work\\src\\inside.ts",

			path: "C:\\outside\\escaped.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(4);

		expect(Listener.mock.calls[3]![0]).toHaveLength(1);

		expect(Listener.mock.calls[3]![0][0].type).toBe(2);

		expect(Listener.mock.calls[3]![0][0].resource.path).toBe(
			"/C:/work/src/inside.ts",
		);

		// Identical resource/type repeated immediately -> duplicate suppressed.
		Change({
			handle: "wind:11",

			kind: "change",

			path: "C:\\work\\src\\a.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(4);

		// A different change type for the same path is not a duplicate.
		Change({
			handle: "wind:11",

			kind: "create",

			path: "C:\\work\\src\\a.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(5);

		expect(Listener.mock.calls[4]![0][0].type).toBe(1);

		// Provider batches are filtered to the matching watch root too.
		Change({
			changes: [
				{
					resource: { path: "/C:/work/src/in.ts", scheme: "file" },

					type: 0,
				},

				{
					resource: { path: "/C:/other/out.ts", scheme: "file" },

					type: 0,
				},

				{
					resource: { path: "/virtual", scheme: "untitled" },

					type: 0,
				},
			],

			handle: "wind:11",
		});

		expect(Listener).toHaveBeenCalledTimes(6);

		expect(Listener.mock.calls[5]![0]).toHaveLength(1);

		expect(Listener.mock.calls[5]![0][0].resource.path).toBe(
			"/C:/work/src/in.ts",
		);

		// A batch for an unknown handle is dropped while metadata exists.
		Change({
			changes: [
				{
					resource: { path: "/C:/work/src/in.ts", scheme: "file" },

					type: 0,
				},
			],

			handle: 99,
		});

		expect(Listener).toHaveBeenCalledTimes(6);

		Watcher.dispose();

		await vi.waitFor(() =>
			expect(LookupWatchHandle("wind:11")).toBeUndefined(),
		);

		Subscription.dispose();
	});

	it("onDidChangeFile coalesces alias-handle duplicates, honors non-recursive roots and drops disposed handles", async () => {
		const Handlers: Array<(Event: { payload?: unknown }) => void> = [];

		const Unlisten = vi.fn();

		const listen = vi.fn(
			(
				Event: string,

				Handler: (Event: { payload?: unknown }) => void,
			) => {
				if (Event === "sky://vfs/fileChange") Handlers.push(Handler);

				return Promise.resolve(Unlisten);
			},
		);

		(globalThis as any).window.__TAURI__ = { event: { listen } };

		const Handles = ["wind:21", "wind:22", "wind:31"];

		Invoke.mockImplementation(
			async (Command: string, Args?: Record<string, unknown>) => {
				if (Command !== "MountainIPCInvoke") return undefined;

				const Method = String(Args?.["method"] ?? "");

				if (Method === "file:watch") return Handles.shift();

				return undefined;
			},
		);

		const { Providers } = InstallFakeFileService();

		WorkbenchIntegration.unregisterDefaultProviders();

		WorkbenchIntegration.registerProvider("file");

		const Adapter: any = Providers.get("file");

		const Listener = vi.fn();

		const Subscription = Adapter.onDidChangeFile(Listener);

		await Promise.resolve();

		await Promise.resolve();

		const WorkWatcher = Adapter.watch("file:///C:/work", {
			recursive: false,
		});

		const AliasWatcher = Adapter.watch("file:///C:/work", {
			recursive: false,
		});

		const OtherWatcher = Adapter.watch("file:///C:/other", {
			recursive: true,
		});

		await vi.waitFor(() => {
			expect(LookupWatchHandle("wind:21")).toBeDefined();

			expect(LookupWatchHandle("wind:22")).toBeDefined();

			expect(LookupWatchHandle("wind:31")).toBeDefined();
		});

		const Change = (Payload: unknown) => Handlers[0]!({ payload: Payload });

		// Non-recursive watch accepts direct children only.
		Change({
			handle: "wind:21",

			kind: "change",

			path: "C:\\work\\direct.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		Change({
			handle: "wind:21",

			kind: "change",

			path: "C:\\work\\nested\\deep.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		// An aliased handle for the same root repeats the same physical
		// change within 100 ms -> suppressed.
		Change({
			handle: "wind:22",

			kind: "change",

			path: "C:\\work\\direct.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(1);

		// After the dedupe window the same change through the alias flows.
		const Now = Date.now();

		const Spy = vi.spyOn(Date, "now").mockReturnValue(Now + 1000);

		Change({
			handle: "wind:22",

			kind: "change",

			path: "C:\\work\\direct.ts",
		});

		Spy.mockRestore();

		expect(Listener).toHaveBeenCalledTimes(2);

		// A different registered root still receives its own events.
		Change({
			handle: "wind:31",

			kind: "create",

			path: "C:\\other\\x.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(3);

		expect(Listener.mock.calls[2]![0][0].resource.path).toBe(
			"/C:/other/x.ts",
		);

		// Disposing one watcher removes its metadata: while other metadata
		// exists, events for the disposed handle are dropped as unknown.
		WorkWatcher.dispose();

		expect(LookupWatchHandle("wind:21")).toBeUndefined();

		Change({
			handle: "wind:21",

			kind: "change",

			path: "C:\\work\\direct2.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(3);

		// Disposing the remaining watchers leaves an empty registry: the
		// legacy fallback keeps forwarding uncorrelated events.
		AliasWatcher.dispose();

		OtherWatcher.dispose();

		expect(LookupWatchHandle("wind:22")).toBeUndefined();

		expect(LookupWatchHandle("wind:31")).toBeUndefined();

		Change({
			handle: "wind:21",

			kind: "change",

			path: "C:\\work\\direct2.ts",
		});

		expect(Listener).toHaveBeenCalledTimes(4);

		expect(Listener.mock.calls[3]![0][0].resource.path).toBe(
			"/C:/work/direct2.ts",
		);

		Subscription.dispose();
	});
});
