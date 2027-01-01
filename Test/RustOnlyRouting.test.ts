/**
 * # Wind/Test/RustOnlyRouting.test.ts: flavor overlay tier deltas and RustOnly routing gate.
 *
 * @module Test/RustOnlyRouting
 *
 * ## Contract
 *
 * - `RustOnly overlay carries every per-subsystem tier from .env.Land.RustOnly`:
 *   for each `Tier<Capability>` routing row in `.env.Land.RustOnly`
 *   (`IPC`, `Terminal`, `SCM`, `Debug`, `LanguageFeatures`, `Search`,
 *   `OutputChannel`, `NativeHost`, `TreeView`, `Storage`, `Model`, `Tasks`,
 *   `Auth`, `Encryption`, `WebSocket`) the `Overlays.RustOnly.Tiers` delta and
 *   the `ResolveRoute({ Flavor: "RustOnly" })` tiers equal the file's value;
 *   `Tasks` is `Mountain` (the generated Tier table defaults it to `Node`,
 *   which would route it to Cocoon); `Auth` defaults to `Mountain` and is
 *   served natively by Mountain's `Authentication::ContractAuthentication`.
 * - `RustOnly route dispatches tasks and auth to MountainIPCInvoke, never
 *   cocoon:request`: with the environment selecting `Flavor=RustOnly`, `tasks`
 *   and `auth` (and `search`) calls reach Mountain's `tasks:*`/`auth:*`/
 *   `search:*` methods; no `cocoon:request` is sent.
 * - `NodeFirst overlay routes application channels through Cocoon while
 *   nativeHost and auth stay on Mountain`: `Flavor=NodeFirst` sends
 *   `search:search` through `cocoon:request`, `nativeHost:getEnvironmentPaths`
 *   and `auth:getSessions` straight to Mountain; `Overlays.NodeFirst.Tiers`
 *   matches `.env.Land.NodeFirst`.
 * - `Full overlay carries its Mist WebSocket and per-subsystem deltas`:
 *   `Overlays.Full.Tiers` matches `.env.Land.Full` (`WebSocket: "Mist"`,
 *   `IPC: "NodeDeferred"`, `Tasks: "Node"`, `Auth: "Mountain"`).
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `window.__TAURI__.core.invoke`; no real Tauri host, Mountain or
 *   Cocoon process is exercised. The overlay rows are compared against the
 *   `.env.Land.*` files on disk; `ExtensionHost` is route-inherent and is not
 *   part of the overlay delta.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Overlays, ResolveRoute } from "../Source/Configuration/Route.js";

const LandRoot = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),

	"..",

	"..",

	"..",
);

/** Application routing tiers every flavor overlay must carry. */
const RoutingTiers = [
	"Auth",

	"Debug",

	"Encryption",

	"IPC",

	"LanguageFeatures",

	"Model",

	"NativeHost",

	"OutputChannel",

	"SCM",

	"Search",

	"Storage",

	"Tasks",

	"Terminal",

	"TreeView",

	"WebSocket",
] as const;

const OriginalEnv = { ...process.env };

const Invoke = vi.fn();

/** Parse `Tier<Capability>=<value>` rows from a `.env.Land.<Flavor>` file. */
function EnvTiers(Flavor: string): Record<string, string> {
	const Text = fs.readFileSync(
		path.join(LandRoot, `.env.Land.${Flavor}`),

		"utf8",
	);

	const Rows: Record<string, string> = {};

	for (const Line of Text.split(/\r?\n/)) {
		const Trimmed = Line.trim();

		if (Trimmed.length === 0 || Trimmed.startsWith("#")) continue;

		const At = Trimmed.indexOf("=");

		if (At <= 0) continue;

		const Key = Trimmed.slice(0, At).trim();

		if (!Key.startsWith("Tier") || Key.length <= 4) continue;

		Rows[Key.slice(4)] = Trimmed.slice(At + 1).trim();
	}

	return Rows;
}

/** Select a flavor through the legacy environment the build resolver hands Wind. */
function SelectFlavor(Flavor: string): void {
	for (const Key of Object.keys(process.env)) {
		if (
			/^(Tier|Land)/.test(Key) ||
			Key === "Variant" ||
			Key === "Flavor" ||
			Key === "ProductFlavor"
		) {
			delete process.env[Key];
		}
	}

	process.env["Flavor"] = Flavor;

	delete (globalThis as any).__LandTiers;
}

/** Import a fresh TauriMainProcessService bound to the current environment. */
async function LoadService(): Promise<{
	TauriMainProcessService: typeof import("../Source/Service/TauriMainProcessService.js").TauriMainProcessService;
}> {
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

	Invoke.mockImplementation(async (Command: string, Args?: any) => {
		if (Command !== "MountainIPCInvoke") return undefined;

		if (Args?.["method"] === "cocoon:request") return "node-result";

		return "mountain-result";
	});

	(globalThis as any).window = {
		__TAURI__: { core: { invoke: Invoke } },
	};
});

afterEach(() => {
	process.env = { ...OriginalEnv };

	delete (globalThis as any).__LandTiers;

	vi.restoreAllMocks();
});

describe("Wind flavor overlay tier routing", () => {
	it("RustOnly overlay carries every per-subsystem tier from .env.Land.RustOnly", () => {
		const Env = EnvTiers("RustOnly");

		const Route = ResolveRoute({ Flavor: "RustOnly" });

		for (const Capability of RoutingTiers) {
			expect(
				Env[Capability],

				`.env.Land.RustOnly Tier${Capability}`,
			).toBeDefined();

			expect(
				Overlays["RustOnly"]?.Body.Tiers?.[Capability],

				`Overlays.RustOnly.Tiers.${Capability}`,
			).toBe(Env[Capability]);

			expect(
				Route.Tiers[Capability],

				`ResolveRoute(RustOnly).Tiers.${Capability}`,
			).toBe(Env[Capability]);
		}

		expect(Env["WebSocket"]).toBe("Disabled");

		expect(Overlays["RustOnly"]?.Body.Tiers?.["Tasks"]).toBe("Mountain");

		expect(Overlays["RustOnly"]?.Body.Tiers?.["Auth"]).toBe("Mountain");
	});

	it("RustOnly route dispatches tasks and auth to MountainIPCInvoke, never cocoon:request", async () => {
		SelectFlavor("RustOnly");

		const { TauriMainProcessService } = await LoadService();

		const Service = new TauriMainProcessService(1);

		await expect(
			Service.getChannel("tasks").call("executeTask", [{ id: "x" }]),
		).resolves.toBe("mountain-result");

		await expect(
			Service.getChannel("auth").call("getSessions", []),
		).resolves.toBe("mountain-result");

		await expect(
			Service.getChannel("search").call("textSearch", [{ pattern: "x" }]),
		).resolves.toBe("mountain-result");

		expect(Methods()).toEqual([
			"tasks:executeTask",

			"auth:getSessions",

			"search:textSearch",
		]);

		expect(Methods()).not.toContain("cocoon:request");
	});

	it("NodeFirst overlay routes application channels through Cocoon while nativeHost stays on Mountain", async () => {
		const Env = EnvTiers("NodeFirst");

		for (const Capability of RoutingTiers) {
			expect(
				Overlays["NodeFirst"]?.Body.Tiers?.[Capability],

				`Overlays.NodeFirst.Tiers.${Capability}`,
			).toBe(Env[Capability]);
		}

		expect(Env["Search"]).toBe("Node");

		expect(Env["NativeHost"]).toBe("Mountain");

		SelectFlavor("NodeFirst");

		const { TauriMainProcessService } = await LoadService();

		const Service = new TauriMainProcessService(1);

		await expect(
			Service.getChannel("search").call("search", [{ pattern: "x" }]),
		).resolves.toBe("node-result");

		await expect(
			Service.getChannel("nativeHost").call("getEnvironmentPaths"),
		).resolves.toBe("mountain-result");

		// Auth stays on Mountain in NodeFirst: Mountain serves `auth:*`
		// natively through Authentication::ContractAuthentication and Cocoon has no auth route.
		await expect(
			Service.getChannel("auth").call("getSessions", []),
		).resolves.toBe("mountain-result");

		expect(Methods()).toEqual([
			"cocoon:request",

			"nativeHost:getEnvironmentPaths",

			"auth:getSessions",
		]);
	});

	it("Full overlay carries its Mist WebSocket and per-subsystem deltas", () => {
		const Env = EnvTiers("Full");

		for (const Capability of RoutingTiers) {
			expect(
				Overlays["Full"]?.Body.Tiers?.[Capability],

				`Overlays.Full.Tiers.${Capability}`,
			).toBe(Env[Capability]);
		}

		expect(Env["WebSocket"]).toBe("Mist");

		expect(Env["IPC"]).toBe("NodeDeferred");

		expect(Env["Tasks"]).toBe("Node");

		expect(Env["Auth"]).toBe("Mountain");

		expect(ResolveRoute({ Flavor: "Full" }).Tiers["WebSocket"]).toBe(
			"Mist",
		);
	});
});
