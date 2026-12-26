/**
 * # Wind/Test/VineGRPCRoute.test.ts: VineGRPC/VineGRPCWeb transport selection gate.
 *
 * @module Test/VineGRPCRoute
 *
 * ## Contract
 *
 * - `ValidateRoute accepts VineGRPC with Shell=Tauri and a Static/Bundled/Sky/Embedded workbench`
 *   and `VineGRPCWeb with Shell=Tauri|Browser` for the same workbenches.
 * - `ValidateRoute refuses VineGRPC with Shell!=Tauri` and `VineGRPCWeb with
 *   Shell=Node|Electron`, naming the offending field.
 * - `ValidateRoute refuses both transports for Workbench=Server|RemoteWeb|Desktop|None`,
 *   naming `Workbench`.
 * - `SelectTransport maps VineGRPC/VineGRPCWeb to their renderer with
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

		Transport: "VineGRPC" as Route["Transport"],

		Workbench: "Static" as Route["Workbench"],

		...Overrides,
	};
}

function gRPCRoute(
	Transport: "VineGRPC" | "VineGRPCWeb",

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

describe("Wind VineGRPC route transport", () => {
	it("ValidateRoute accepts VineGRPC and VineGRPCWeb on supported shapes", () => {
		expect(ValidateRoute(Shape())).toEqual([]);

		expect(
			ValidateRoute(
				Shape({ Shell: "Browser", Transport: "VineGRPCWeb" }),
			),
		).toEqual([]);

		expect(
			ValidateRoute(Shape({ Shell: "Tauri", Transport: "VineGRPCWeb" })),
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

	it("ValidateRoute refuses VineGRPC and VineGRPCWeb on invalid shells", () => {
		expect(
			ValidateRoute(Shape({ Shell: "Browser", Transport: "VineGRPC" })),
		).toContain("Transport=VineGRPC requires Shell=Tauri (got Browser)");

		expect(
			ValidateRoute(Shape({ Shell: "Node", Transport: "VineGRPC" })),
		).toContain("Transport=VineGRPC requires Shell=Tauri (got Node)");

		expect(
			ValidateRoute(Shape({ Shell: "Node", Transport: "VineGRPCWeb" })),
		).toContain(
			"Transport=VineGRPCWeb requires Shell=Tauri|Browser (got Node)",
		);

		expect(
			ValidateRoute(
				Shape({ Shell: "Electron", Transport: "VineGRPCWeb" }),
			),
		).toContain(
			"Transport=VineGRPCWeb requires Shell=Tauri|Browser (got Electron)",
		);
	});

	it("ValidateRoute refuses unsupported workbenches for both transports", () => {
		for (const Workbench of [
			"Server",

			"RemoteWeb",

			"Desktop",

			"None",
		] as const) {
			for (const Transport of ["VineGRPC", "VineGRPCWeb"] as const) {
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
		expect(SelectTransport(gRPCRoute("VineGRPC"))).toEqual({
			LegacyEvents: false,

			MainProcessService: "GrpcChannelClient",

			Renderer: "VineGRPC",
		});

		expect(SelectTransport(gRPCRoute("VineGRPCWeb", "Browser"))).toEqual({
			LegacyEvents: false,

			MainProcessService: "GrpcChannelClient",

			Renderer: "VineGRPCWeb",
		});

		expect(RendererPlan(gRPCRoute("VineGRPC")).Bridge).toBe(
			"GrpcChannelClient",
		);

		expect(RendererPlan(gRPCRoute("VineGRPCWeb", "Browser")).Bridge).toBe(
			"GrpcChannelClient",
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
