/**
 * # Wind/Test/NodeFirstRouting.test.ts: Mountain-owned native routing under NodeFirst tiers.
 *
 * @module Test/NodeFirstRouting
 *
 * ## Contract
 *
 * - `nativeHost` commands (`getEnvironmentPaths`, `showMessageBox`,
 *   `getOSProperties`, `getOSColorScheme`) dispatch straight to
 *   `MountainIPCInvoke` with the `nativeHost:*` method and return Mountain's
 *   result even when `TierIPC=Node` and `TierNativeHost=Node`; they never go
 *   through `cocoon:request` (which would answer `null`).
 * - `window:getZoom` / `window:setZoom` dispatch straight to Mountain when
 *   `TierIPC=Node`; a `null` Mountain acknowledgement is preserved.
 * - `dialog:showOpenDialog` and `nativeDialog:showOpenDialog` dispatch straight
 *   to Mountain.
 * - Node-tier application channels (`commands`, `search`) still route through
 *   `cocoon:request` with their original method and params.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `window.__TAURI__.core.invoke` and injects `__LandTiers`; no real
 *   Tauri host, Mountain or Cocoon process is exercised.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const LandRoot = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),

	"..",

	"..",

	"..",
);

const Invoke = vi.fn();

async function LoadService(Tiers: Record<string, string>): Promise<{

	TauriMainProcessService: typeof import("../Source/Service/TauriMainProcessService.js").TauriMainProcessService;
}> {

	(globalThis as any).__LandTiers = Tiers;

	vi.resetModules();

	const { TauriMainProcessService } =
		await import("../Source/Service/TauriMainProcessService.js");

	return { TauriMainProcessService };
}

/** Methods sent to `MountainIPCInvoke`, in call order. */
function Methods(): unknown[] {

	return Invoke.mock.calls.map(([, Args]: any[]) => Args?.["method"]);
}

beforeEach(() => {
	Invoke.mockReset();

	(globalThis as any).window = {
		__TAURI__: { core: { invoke: Invoke } },
	};
});

afterEach(() => {
	delete (globalThis as any).__LandTiers;

	vi.restoreAllMocks();
});

describe("NodeFirst Mountain-owned native routing", () => {
	it("NodeFirst overlay keeps nativeHost on Mountain while application tiers stay Node", () => {
		const Text = fs.readFileSync(
			path.join(LandRoot, ".env.Land.NodeFirst"),

			"utf8",
		);

		const Rows: Record<string, string> = {};

		for (const Line of Text.split(/\r?\n/)) {
			const Trimmed = Line.trim();

			if (Trimmed.length === 0 || Trimmed.startsWith("#")) continue;

			const At = Trimmed.indexOf("=");

			if (At > 0)

				Rows[Trimmed.slice(0, At).trim()] = Trimmed.slice(
					At + 1,
				).trim();
		}

		expect(Rows["TierIPC"]).toBe("Node");

		expect(Rows["TierNativeHost"]).toBe("Mountain");

		expect(Rows["TierSearch"]).toBe("Node");

		expect(Rows["TierTasks"]).toBe("Node");
	});

	it("pins nativeHost calls to Mountain when TierIPC and TierNativeHost are Node", async () => {
		const Paths = {
			builtinExtensionsPath: "/ext",

			homeDir: "/home/u",

			logsPath: "/logs",

			tmpDir: "/tmp",

			userDataDir: "/ud",
		};

		const Message = { checkboxChecked: false, response: 0 };

		const OSProperties = { platform: "win32" };

		const ColorScheme = { dark: true, highContrast: false };

		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "cocoon:request") return null;

			if (Args?.["method"] === "nativeHost:getEnvironmentPaths")

				return Paths;

			if (Args?.["method"] === "nativeHost:showMessageBox")

				return Message;

			if (Args?.["method"] === "nativeHost:getOSProperties")

				return OSProperties;

			if (Args?.["method"] === "nativeHost:getOSColorScheme")

				return ColorScheme;

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			IPC: "Node",

			NativeHost: "Node",
		});

		const Service = new TauriMainProcessService(1);

		await expect(
			Service.getChannel("nativeHost").call("getEnvironmentPaths"),
		).resolves.toEqual(Paths);

		await expect(
			Service.getChannel("nativeHost").call("showMessageBox", [
				{ message: "Delete?" },
			]),
		).resolves.toEqual(Message);

		await expect(
			Service.getChannel("nativeHost").call("getOSProperties"),
		).resolves.toEqual(OSProperties);

		await expect(
			Service.getChannel("nativeHost").call("getOSColorScheme"),
		).resolves.toEqual(ColorScheme);

		expect(Methods()).toEqual([
			"nativeHost:getEnvironmentPaths",

			"nativeHost:showMessageBox",

			"nativeHost:getOSProperties",

			"nativeHost:getOSColorScheme",
		]);

		expect(Methods()).not.toContain("cocoon:request");
	});

	it("pins window zoom calls to Mountain when TierIPC is Node", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "window:getZoom") return 1.25;

			if (Args?.["method"] === "window:setZoom") return null;

			if (Args?.["method"] === "cocoon:request") return null;

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			IPC: "Node",

			NativeHost: "Node",
		});

		const Service = new TauriMainProcessService(1);

		await expect(
			Service.getChannel("window").call("getZoom"),
		).resolves.toBe(1.25);

		await expect(
			Service.getChannel("window").call("setZoom", [1.25]),
		).resolves.toBeNull();

		expect(Methods()).toEqual(["window:getZoom", "window:setZoom"]);
	});

	it("pins dialog and nativeDialog calls to Mountain", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "dialog:showOpenDialog") return ["/x"];

			if (Args?.["method"] === "nativeDialog:showOpenDialog")

				return ["/y"];

			if (Args?.["method"] === "cocoon:request") return null;

			return undefined;
		});

		const { TauriMainProcessService } = await LoadService({
			IPC: "Node",

			NativeHost: "Node",
		});

		const Service = new TauriMainProcessService(1);

		await expect(
			Service.getChannel("dialog").call("showOpenDialog", [{}]),
		).resolves.toEqual(["/x"]);

		await expect(
			Service.getChannel("nativeDialog").call("showOpenDialog", [{}]),
		).resolves.toEqual(["/y"]);

		expect(Methods()).toEqual([
			"dialog:showOpenDialog",

			"nativeDialog:showOpenDialog",
		]);
	});

	it("keeps Node-tier application channels on cocoon:request", async () => {
		Invoke.mockImplementation(async (_Command: string, Args?: any) => {
			if (Args?.["method"] === "cocoon:request") return "node-result";

			return "mountain-result";
		});

		const { TauriMainProcessService } = await LoadService({
			IPC: "Node",

			NativeHost: "Node",

			Search: "Node",
		});

		const Service = new TauriMainProcessService(1);

		await expect(
			Service.getChannel("commands").call("execute", ["x"]),
		).resolves.toBe("node-result");

		await expect(
			Service.getChannel("search").call("search", [{ pattern: "x" }]),
		).resolves.toBe("node-result");

		expect(Methods()).toEqual(["cocoon:request", "cocoon:request"]);

		expect(Invoke.mock.calls[0]?.[1]?.["params"]).toEqual([
			"commands:execute",

			"x",
		]);

		expect(Invoke.mock.calls[1]?.[1]?.["params"]).toEqual([
			"search:search",

			{ pattern: "x" },
		]);
	});
});
