/**
 * # Wind/Test/VinegRPCRoute.test.ts: VinegRPC/VinegRPCWeb transport selection gate.
 *
 * @module Test/VinegRPCRoute
 *
 * ## Contract
 *
 * - `ValidateRoute accepts VinegRPC with Shell=Tauri and a Static/Bundled/Sky/Embedded workbench`
 *   and `VinegRPCWeb with Shell=Tauri|Browser` for the same workbenches.
 * - `ValidateRoute refuses VinegRPC with Shell!=Tauri` and `VinegRPCWeb with
 *   Shell=Node|Electron`, naming the offending field.
 * - `ValidateRoute refuses both transports for Workbench=Server|RemoteWeb|Desktop|None`,
 *   naming `Workbench`.
 * - `SelectTransport maps VinegRPC/VinegRPCWeb to their renderer with
 *   LegacyEvents false and MainProcessService gRPCChannelClient`.
 * - `RendererPlan maps both to Bridge gRPCChannelClient` and keeps the Tauri
 *   default routes unchanged.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Static route selection only; no gRPC server or bridge is exercised.
 */

import { describe, expect, it } from "vitest";

import {
	RendererPlan,
	ResolveRoute,
	SelectTransport,
	ValidateRoute,
	type Route,
} from "../Source/Configuration/Route.js";

function Shape(
	Overrides: Partial<
		Pick<
			Route,

			"Shell" | "Workbench" | "ExtensionHost" | "Transport" | "Compile"
		>
	> = {},
) {

	return {
		Compile: ["Static"] as Route["Compile"],

		ExtensionHost: "None" as Route["ExtensionHost"],

		Shell: "Tauri" as Route["Shell"],

		Transport: "VinegRPC" as Route["Transport"],

		Workbench: "Static" as Route["Workbench"],

		...Overrides,
	};
}

function gRPCRoute(
	Transport: "VinegRPC" | "VinegRPCWeb",

	Shell: "Tauri" | "Browser" = "Tauri",
): Route {

	return ResolveRoute({
		LandCompile: "Static",

		LandExtensionHost: "None",

		LandShell: Shell,

		LandTransport: Transport,

		LandWorkbench: "Static",
	});
}

describe("Wind VinegRPC route transport", () => {
	it("ValidateRoute accepts VinegRPC and VinegRPCWeb on supported shapes", () => {
		expect(ValidateRoute(Shape())).toEqual([]);

		expect(
			ValidateRoute(
				Shape({ Shell: "Browser", Transport: "VinegRPCWeb" }),
			),
		).toEqual([]);

		expect(
			ValidateRoute(Shape({ Shell: "Tauri", Transport: "VinegRPCWeb" })),
		).toEqual([]);

		for (const Workbench of [
			"Static",

			"Bundled",

			"Sky",

			"Embedded",
		] as const) {
			expect(
				ValidateRoute(
					Shape({
						ExtensionHost:
							Workbench === "Static" ? "None" : "CocoonNode",

						Workbench,
					}),
				),

				Workbench,
			).toEqual([]);
		}
	});

	it("ValidateRoute refuses VinegRPC and VinegRPCWeb on invalid shells", () => {
		expect(
			ValidateRoute(Shape({ Shell: "Browser", Transport: "VinegRPC" })),
		).toContain("Transport=VinegRPC requires Shell=Tauri (got Browser)");

		expect(
			ValidateRoute(Shape({ Shell: "Node", Transport: "VinegRPC" })),
		).toContain("Transport=VinegRPC requires Shell=Tauri (got Node)");

		expect(
			ValidateRoute(Shape({ Shell: "Node", Transport: "VinegRPCWeb" })),
		).toContain(
			"Transport=VinegRPCWeb requires Shell=Tauri|Browser (got Node)",
		);

		expect(
			ValidateRoute(
				Shape({ Shell: "Electron", Transport: "VinegRPCWeb" }),
			),
		).toContain(
			"Transport=VinegRPCWeb requires Shell=Tauri|Browser (got Electron)",
		);
	});

	it("ValidateRoute refuses unsupported workbenches for both transports", () => {
		for (const Workbench of [
			"Server",

			"RemoteWeb",

			"Desktop",

			"None",
		] as const) {
			for (const Transport of ["VinegRPC", "VinegRPCWeb"] as const) {
				expect(
					ValidateRoute(
						Shape({
							ExtensionHost: "ServerNode",

							Transport,

							Workbench,
						}),
					),

					`${Transport}/${Workbench}`,
				).toContain(
					`Transport=${Transport} requires Workbench=Static|Bundled|Sky|Embedded (got ${Workbench})`,
				);
			}
		}
	});

	it("SelectTransport maps both gRPC transports to gRPCChannelClient", () => {
		expect(SelectTransport(gRPCRoute("VinegRPC"))).toEqual({
			LegacyEvents: false,

			MainProcessService: "gRPCChannelClient",

			Renderer: "VinegRPC",
		});

		expect(SelectTransport(gRPCRoute("VinegRPCWeb", "Browser"))).toEqual({
			LegacyEvents: false,

			MainProcessService: "gRPCChannelClient",

			Renderer: "VinegRPCWeb",
		});

		expect(RendererPlan(gRPCRoute("VinegRPC")).Bridge).toBe(
			"gRPCChannelClient",
		);

		expect(RendererPlan(gRPCRoute("VinegRPCWeb", "Browser")).Bridge).toBe(
			"gRPCChannelClient",
		);
	});

	it("keeps the Tauri default unchanged", () => {
		const Default = ResolveRoute({ Variant: "Mountain" });

		expect(SelectTransport(Default)).toEqual({
			LegacyEvents: true,

			MainProcessService: "TauriMainProcessService",

			Renderer: "TauriChannel",
		});

		expect(RendererPlan(Default).Bridge).toBe("TauriMainProcessService");
	});
});
