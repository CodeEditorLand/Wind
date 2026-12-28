/**
 * # Wind/Test/VariantTransportResolution.test.ts: route manifest fields select
 * the declared transport runtime path.
 *
 * ## Contract
 *
 * - A profile environment carrying the full route manifest (`LandShell`,
 *   `LandWorkbench`, `LandExtensionHost`, `LandTransport`, `LandCompile`,
 *   `LandProfile`) resolves the preset's own transport instead of the lossy
 *   `LandRoute` R-id catalog shape.
 * - `VinegRPC`/`VinegRPCWeb` resolve to `gRPCChannelClient` (the
 *   `Vine.RendererService` client); `TauriChannel`/`TauriIPC` resolve to the
 *   R5 `TauriChannelClient` on vanilla workbenches and the legacy bridge on
 *   `Sky`; `ElectronIPC` stays a non-Tauri renderer selection.
 * - Without `LandTransport`, `LandRoute=R3` still falls back to the R3
 *   catalog shape (`TauriIPC`), which is the defect the manifest fields close.
 *
 * Limits: pure resolution and selection; does not launch a renderer or gRPC
 * server.
 */

import { describe, expect, it } from "vitest";

import {
	RendererPlan,
	ResolveRoute,
	SelectTransport,
} from "../Source/Configuration/Route.js";

const Manifest = (
	Profile: string,

	Preset: string,

	Route: string,

	Shell: string,

	Workbench: string,

	ExtensionHost: string,

	Transport: string,

	Compile: string,
): Record<string, string> => ({
	LandCompile: Compile,

	LandExtensionHost: ExtensionHost,

	LandPreset: Preset,

	LandProfile: Profile,

	LandRoute: Route,

	LandShell: Shell,

	LandTransport: Transport,

	LandWorkbench: Workbench,

	Variant: "Mountain",
});

describe("Wind variant transport resolution", () => {
	it("resolves VinegRPC to the gRPC renderer client", () => {
		const Route = ResolveRoute(
			Manifest(
				"debug-vine-grpc",

				"VinegRPC",

				"R3",

				"Tauri",

				"Static",

				"CocoonNode",

				"VinegRPC",

				"Static,ExtensionHost",
			),
		);

		expect(Route.Transport).toBe("VinegRPC");

		expect(Route.Workbench).toBe("Static");

		expect(SelectTransport(Route)).toEqual({
			LegacyEvents: false,

			MainProcessService: "gRPCChannelClient",

			Renderer: "VinegRPC",
		});

		expect(RendererPlan(Route).Bridge).toBe("gRPCChannelClient");
	});

	it("resolves VinegRPCWeb to the gRPC-Web renderer client", () => {
		const Route = ResolveRoute(
			Manifest(
				"debug-vine-grpc-web",

				"VinegRPCWeb",

				"R3",

				"Tauri",

				"Static",

				"CocoonNode",

				"VinegRPCWeb",

				"Static,ExtensionHost",
			),
		);

		expect(Route.Transport).toBe("VinegRPCWeb");

		expect(SelectTransport(Route).Renderer).toBe("VinegRPCWeb");

		expect(SelectTransport(Route).MainProcessService).toBe(
			"gRPCChannelClient",
		);

		expect(RendererPlan(Route).Bridge).toBe("gRPCChannelClient");
	});

	it("resolves the IPC preset to the TauriChannel runtime selection", () => {
		const Route = ResolveRoute(
			Manifest(
				"debug-ipc",

				"IPC",

				"R5",

				"Tauri",

				"Bundled",

				"CocoonNode",

				"TauriChannel",

				"IPC",
			),
		);

		expect(Route.Transport).toBe("TauriChannel");

		expect(Route.Workbench).toBe("Bundled");

		expect(SelectTransport(Route)).toEqual({
			LegacyEvents: false,

			MainProcessService: "TauriChannelClient",

			Renderer: "TauriChannel",
		});

		expect(RendererPlan(Route).Embedded).toBe(true);
	});

	it("resolves the Sky preset to the Tauri IPC bridge over the Sky workbench", () => {
		const Route = ResolveRoute(
			Manifest(
				"debug-sky",

				"Sky",

				"R25",

				"Tauri",

				"Sky",

				"CocoonNode",

				"TauriIPC",

				"Static,ExtensionHost",
			),
		);

		expect(Route.Transport).toBe("TauriIPC");

		expect(Route.Workbench).toBe("Sky");

		expect(SelectTransport(Route)).toEqual({
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriChannel",
		});
	});

	it("resolves Static, Embedded and Minimal shapes to the vanilla TauriChannelClient", () => {
		const Cases = [
			["debug-static", "Static", "R4", "Static", "None", "Static"],
			[
				"debug-embedded",
				"Embedded",
				"R30",
				"Embedded",
				"CocoonNode",
				"Static,ExtensionHost",
			],
			["debug-minimal", "Minimal", "R31", "Embedded", "None", "Static"],
		] as const;

		for (const [
			Profile,

			Preset,

			RouteId,

			Workbench,

			ExtensionHost,

			Compile,
		] of Cases) {
			const Route = ResolveRoute(
				Manifest(
					Profile,

					Preset,

					RouteId,

					"Tauri",

					Workbench,

					ExtensionHost,

					"TauriIPC",

					Compile,
				),
			);

			expect(Route.Transport, Profile).toBe("TauriIPC");

			expect(Route.Workbench, Profile).toBe(Workbench);

			expect(SelectTransport(Route), Profile).toEqual({
				LegacyEvents: false,

				MainProcessService: "TauriChannelClient",

				Renderer: "TauriChannel",
			});

			expect(RendererPlan(Route).Embedded, Profile).toBe(
				Workbench !== "Static",
			);
		}
	});

	it("keeps ElectronIPC as a non-Tauri renderer selection", () => {
		const Route = ResolveRoute(
			Manifest(
				"debug-electron",

				"Electron",

				"R7",

				"Electron",

				"Desktop",

				"ServerNode",

				"ElectronIPC",

				"Desktop",
			),
		);

		expect(Route.Transport).toBe("ElectronIPC");

		expect(SelectTransport(Route)).toEqual({
			LegacyEvents: false,

			MainProcessService: "None",

			Renderer: "ElectronIPC",
		});

		expect(RendererPlan(Route).Bridge).toBe("ElectronIPC");
	});

	it("without LandTransport, R3 falls back to the shared catalog shape", () => {
		const Route = ResolveRoute({
			LandPreset: "VinegRPC",

			LandRoute: "R3",

			Variant: "Mountain",
		});

		expect(Route.Transport).toBe("TauriIPC");
	});
});
