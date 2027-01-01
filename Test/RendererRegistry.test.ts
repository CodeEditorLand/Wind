/**
 * # Wind/Test/RendererRegistry.test.ts: multi-window / multi-host renderer registry gate.
 *
 * @module Test/RendererRegistry
 *
 * ## Contract
 *
 * - `ForWindow caches one service per window and isolates channel caches`:
 *   `ForWindow(1)` returns the same instance twice; `ForWindow(2)` is a
 *   different instance whose `getChannel("commands")` differs from window 1's
 *   (no shared channel cache across windows); `Keys()`/`Size()` report both;
 *   `DisposeWindow(2)` disposes and drops only window 2.
 * - `ForHost caches one service per host` distinct from window services;
 *   `DisposeHost` drops it and returns `true` only once.
 * - `Multiplicity reports the route axes`: R35 `Windows: Multi`, R36
 *   `Workspace: Multi`, R37 and R16 `Hosts: Multi`; the default Sky route is
 *   single on every axis.
 * - `a headless route refuses window/host renderers`: R33 `ForWindow`/`ForHost`
 *   throw `RendererRegistry: headless route has no renderer` and create nothing.
 * - `a route without a Wind renderer transport refuses window/host renderers`:
 *   routes whose renderer wire is not Wind's (`Plan.MainProcessService ===
 *   "None"`: R1 `ServerWS`, R23/R40 `WebSocketDirect`, R7 `ElectronIPC`, R8
 *   `None`) throw `RendererRegistry: route <id> has no Wind renderer transport
 *   (renderer <name>)` and create nothing, instead of constructing a fake
 *   `TauriMainProcessService`.
 * - `Create is called once per key`: a custom factory receives the scope key,
 *   kind and id once per key.
 * - `a VinegRPC route creates the gRPC RendererService client`: the default
 *   factory follows `SelectTransport`/`MainProcessServiceFactory` and returns a
 *   client whose `getChannel` is the shared channel bridge over gRPC.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Does not create webview windows or extension hosts (Mountain owns
 *   multiplicity); this gate covers Wind's per-scope renderer instances.
 */

import { describe, expect, it, vi } from "vitest";

import { ResolveRoute, WindRoute } from "../Source/Configuration/Route.js";
import { CreateRendererRegistry } from "../Source/Service/RendererRegistry.js";
import { TauriMainProcessService } from "../Source/Service/TauriMainProcessService.js";

describe("Wind renderer registry", () => {
	it("ForWindow caches one service per window and isolates channel caches", () => {
		const Registry = CreateRendererRegistry(
			ResolveRoute({ LandRoute: "R35" }),
		);

		const First = Registry.ForWindow(1);

		expect(Registry.ForWindow(1)).toBe(First);

		const Second = Registry.ForWindow(2);

		expect(Second).not.toBe(First);

		expect(Second).toBeInstanceOf(TauriMainProcessService);

		const ChannelOne = First.getChannel("commands");

		expect(Second.getChannel("commands")).not.toBe(ChannelOne);

		expect(First.getChannel("commands")).toBe(ChannelOne);

		expect(Registry.Keys().sort()).toEqual(["window:1", "window:2"]);

		expect(Registry.Size()).toBe(2);

		expect(Registry.DisposeWindow(2)).toBe(true);

		expect(Registry.DisposeWindow(2)).toBe(false);

		expect(Registry.Size()).toBe(1);

		expect(Registry.ForWindow(2)).not.toBe(Second);
	});

	it("ForHost caches one service per host", () => {
		const Registry = CreateRendererRegistry(
			ResolveRoute({ LandRoute: "R37" }),
		);

		const Host = Registry.ForHost("cocoon");

		expect(Registry.ForHost("cocoon")).toBe(Host);

		expect(Registry.ForHost("worker")).not.toBe(Host);

		expect(Registry.ForHost("cocoon")).not.toBe(
			Registry.ForWindow("cocoon"),
		);

		expect(Registry.DisposeHost("cocoon")).toBe(true);

		expect(Registry.DisposeHost("cocoon")).toBe(false);

		expect(Registry.Keys().sort()).toEqual([
			"host:worker",

			"window:cocoon",
		]);
	});

	it("Multiplicity reports the route axes", () => {
		expect(
			CreateRendererRegistry(ResolveRoute({ LandRoute: "R35" }))
				.Multiplicity,
		).toEqual({ Hosts: "Single", Windows: "Multi", Workspace: "Single" });

		expect(
			CreateRendererRegistry(ResolveRoute({ LandRoute: "R36" }))
				.Multiplicity,
		).toEqual({ Hosts: "Single", Windows: "Single", Workspace: "Multi" });

		for (const ID of ["R16", "R37"]) {
			expect(
				CreateRendererRegistry(ResolveRoute({ LandRoute: ID }))
					.Multiplicity,

				ID,
			).toEqual({
				Hosts: "Multi",
				Windows: "Single",
				Workspace: "Single",
			});
		}

		expect(CreateRendererRegistry(WindRoute).Multiplicity).toEqual({
			Hosts: "Single",

			Windows: "Single",

			Workspace: "Single",
		});
	});

	it("a headless route refuses window/host renderers", () => {
		const Registry = CreateRendererRegistry(
			ResolveRoute({ LandRoute: "R33" }),
		);

		expect(Registry.Plan.Headless).toBe(true);

		expect(() => Registry.ForWindow(1)).toThrow(
			"RendererRegistry: headless route has no renderer",
		);

		expect(() => Registry.ForHost("cocoon")).toThrow(
			"RendererRegistry: headless route has no renderer",
		);

		expect(Registry.Size()).toBe(0);
	});

	it("a route without a Wind renderer transport refuses window/host renderers", () => {
		for (const [ID, Renderer] of [
			["R1", "ServerWS"],

			["R7", "ElectronIPC"],

			["R8", "None"],

			["R23", "WebSocketDirect"],

			["R40", "WebSocketDirect"],
		] as const) {
			const Registry = CreateRendererRegistry(
				ResolveRoute({ LandRoute: ID }),
			);

			const Message = `RendererRegistry: route ${ID} has no Wind renderer transport (renderer ${Renderer})`;

			expect(Registry.Plan.Headless, ID).toBe(false);

			expect(() => Registry.ForWindow(1), ID).toThrow(Message);

			expect(() => Registry.ForHost("cocoon"), ID).toThrow(Message);

			expect(Registry.Size(), ID).toBe(0);
		}
	});

	it("Create is called once per key", () => {
		const Create = vi.fn(
			(_Key: string, _Kind: string, ID: number | string) =>
				new TauriMainProcessService(typeof ID === "number" ? ID : 0),
		);

		const Registry = CreateRendererRegistry(
			ResolveRoute({ LandRoute: "R35" }),

			Create as any,
		);

		Registry.ForWindow(3);

		Registry.ForWindow(3);

		Registry.ForHost("h1");

		expect(Create).toHaveBeenCalledTimes(2);

		expect(Create).toHaveBeenCalledWith("window:3", "Window", 3);

		expect(Create).toHaveBeenCalledWith("host:h1", "Host", "h1");
	});

	it("a VinegRPC route creates the gRPC RendererService client", () => {
		const Registry = CreateRendererRegistry(
			ResolveRoute({ LandRoute: "VinegRPC" }),
		);

		const Service = Registry.ForWindow(1) as unknown as {
			readonly Strategy?: string;

			getChannel(Name: string): unknown;

			dispose(): void;
		};

		expect(Service).not.toBeInstanceOf(TauriMainProcessService);

		expect(typeof Service.getChannel).toBe("function");

		expect(Service.Strategy).toBe("NativeH2");

		Registry.DisposeWindow(1);
	});
});
