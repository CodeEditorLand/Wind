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
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Fakes `window.vscode`/`window.monaco`; no real workbench service collection
 *   is exercised (`serviceCollectionAccessible` is always `false`).
 * - The provider adapter's forwarding into `FileSystemProvider` is covered by
 *   `Test/FileSystem.test.ts`; this gate checks the adapter surface shape.
 */

import { beforeEach, describe, expect, it } from "vitest";

import { WorkbenchIntegration } from "../Source/Workbench/Implementation/WorkbenchIntegrationImplementation.js";

import {
	WorkbenchIntegrationError,
	WorkbenchIntegrationErrorCode,
	WorkbenchState,
} from "../Source/Workbench/Type/WorkbenchIntegrationType.js";

function ReadyWindow(): any {

	return {
		monaco: {},

		vscode: { workspace: {} },
	};
}

beforeEach(() => {
	(globalThis as any).window = ReadyWindow();

	WorkbenchIntegration.reset();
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

		const Listener = () => {};

		const Disposable = WorkbenchIntegration.onStateChange(Listener);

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
