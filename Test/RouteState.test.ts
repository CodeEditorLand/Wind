/**
 * # Wind/Test/RouteState.test.ts: RouteState ledger gate, generated-tree
 * agreement and gate receipts.
 *
 * @module Test/RouteState
 *
 * ## Contract
 *
 * - `RouteState ledger is valid and enforces the product boundary`: reads Water
 *   `Target/RouteState.json`; `schema` is `RouteState/0.1.0`; `states` lists
 *   match `surfaces[]` rows; `counts.total` and `counts.ProductTile` match the
 *   rows; a `ProductTile` row has `Product: true`, `Corroborated: true`,
 *   `Gate: true` and `From != "DriverCandidate"`; every other row has
 *   `Product: false`.
 * - `Water route partition is complete`: `Coverage.json` route partition
 *   `declared = observed union policySkipped union unobservable union gap` has
 *   `gap 0`, `unmatched 0`, `policyMissing 0` (control stays outside
 *   `declared`).
 * - `generated SurfaceTable equals the Water SurfaceTable product rows`: the
 *   rows imported from `Configuration/Generated/SurfaceTable.ts` equal the
 *   Water `Target/SurfaceTable.json` `surfaces` whose `surface` is a
 *   `ProductTile` row; no non-product row is emitted.
 * - `every generated SurfaceTable row is a ProductTile surface with policy
 *   evidence`: every `SURFACE_TABLE` row maps to a RouteState surface (by
 *   `surface`, `VSCodeAPI/<namespace>/<name>`, `<namespace>/<name>`,
 *   `ExtHostRPC/<name>` or `Node/<name>`), that row is `ProductTile` with
 *   `Product: true`, a non-null `Policy` and a Water `Policy.json` row with a
 *   non-empty `Reason` and either evidence rows (`Witness`/`Evidence`/
 *   `Callees`) or a `Pure` local closure with empty `Channel`.
 * - `generated Policy table equals Water Policy product rows`: every
 *   `POLICY_TABLE` row exists in Water `Policy.json` with the same
 *   effect/strategy/channel/skip, every Water policy row whose surface is
 *   `ProductTile` is present, and no non-product policy row is emitted.
 * - `generated Protocol, Shortcuts and UI tables equal Water ledgers`:
 *   `PROTOCOL_COUNTS` equals the Water `Protocol.json` counts, every
 *   `PROTOCOL_SHAPES` row is a `shapeMethods` key with the exact method list
 *   and `methodCount`, every `shapeNames` entry has a shape row, every
 *   `PROTOCOL_METHODS` row is a unique `(shape, method)` pair declared by
 *   `shapeMethods` and the pair total equals the summed `shapeMethods`
 *   lengths; `SHORTCUT_TABLE` maps each Water
 *   `Shortcuts.json` row (`Surface`, `Kind`, `Provider`, `Entries[0].Args`/
 *   `Result`) one-to-one; `UI_SCENARIOS` maps each Water `UI.json` scenario
 *   (`Id`, `Kind`, `Command`, `Title`) one-to-one and `UI_COUNTS` equals the
 *   Water `UI.json` counts.
 * - `writes deterministic Wind and Corroboration receipts`: writes
 *   `Target/receipts/Wind.json` (schema `WindBridge/0.1.0`) with the counts
 *   above and a SHA-256 digest, and `Target/receipts/Corroboration.json` in
 *   Water's corroboration row schema (`{Surface, Sources, Independent, Agree,
 *   Witness}`) for every generated SurfaceTable surface; two writes are
 *   byte-identical. `Independent` is `true` only when Water
 *   `Harness/Events.json` has a probe event on that surface (shape port,
 *   `<shape>/$method` port or the Water alias `MainThreadChatAgents2` ->
 *   `MainThreadChatAgentsShape2`); every emitted product surface is probe
 *   backed (`corroborationNotIndependent` 0). The corroboration file lives
 *   under Wind `Target/` only and is never written into Water `Target/`.
 * - `MUST` fail with a clear message when Water's `RouteState.json`,
 *   `Coverage.json`, `Policy.json`, `SurfaceTable.json` or
 *   `Harness/Events.json` is absent; no silent skip.
 *
 * ## Limits
 *
 * - Reads Water `Target/` at test time; does not promote or demote rows
 *   (Water `Flow::RouteState` owns `Promote`/`Demote`).
 * - Receipts are written under Wind `Target/` (gitignored), not checked in.
 */

import crypto from "node:crypto";

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { POLICY_TABLE } from "../Configuration/Generated/Policy.js";

import {
	PROTOCOL_COUNTS,
	PROTOCOL_METHODS,
	PROTOCOL_SHAPES,
} from "../Configuration/Generated/Protocol.js";

import { SHORTCUT_TABLE } from "../Configuration/Generated/Shortcuts.js";

import { SURFACE_TABLE } from "../Configuration/Generated/SurfaceTable.js";

import { UI_COUNTS, UI_SCENARIOS } from "../Configuration/Generated/UI.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Root = path.resolve(Here, "..");

function WaterTarget(): string {

	const Candidates = [
		process.env["WATER_TARGET"],

		path.resolve(Here, "../../Water/Target"),

		path.resolve(Here, "../../../Element/Water/Target"),
	].filter(
		(Each): Each is string => typeof Each === "string" && Each.length > 0,
	);

	for (const Candidate of Candidates) {
		if (
			fs.existsSync(path.join(Candidate, "RouteState.json")) &&
			fs.existsSync(path.join(Candidate, "Coverage.json")) &&
			fs.existsSync(path.join(Candidate, "Policy.json")) &&
			fs.existsSync(path.join(Candidate, "SurfaceTable.json")) &&
			fs.existsSync(path.join(Candidate, "Harness", "Events.json"))
		) {
			return Candidate;
		}
	}

	throw new Error(
		`Water ledger missing: expected RouteState.json, Coverage.json, Policy.json, SurfaceTable.json and Harness/Events.json under ${Candidates.join(", ")}; set WATER_TARGET`,
	);
}

const Target = WaterTarget();

const Read = (Name: string): any =>
	JSON.parse(fs.readFileSync(path.join(Target, Name), "utf8"));

const RouteState = Read("RouteState.json");

const Coverage = Read("Coverage.json");

const Policy = Read("Policy.json");

const SurfaceLedger = Read("SurfaceTable.json");

const ProtocolLedger = Read("Protocol.json");

const ShortcutLedger = Read("Shortcuts.json");

const UILedger = Read("UI.json");

const Events: any = JSON.parse(
	fs.readFileSync(path.join(Target, "Harness", "Events.json"), "utf8"),
);

const ProductTile = new Set<string>(RouteState.states.ProductTile as string[]);

const ProbeAliases: Readonly<Record<string, string>> = {

	"ExtHostRPC/MainThreadChatAgents2": "ExtHostRPC/MainThreadChatAgentsShape2",

	"ExtHostRPC/MainThreadChatSkills":
		"ExtHostRPC/MainThreadLanguageModelToolsShape",
};

const ProbePorts = new Map<string, number>();

for (const Event of Events.events as any[]) {

	const Port = String(Event.Port ?? "");

	if (Port.length === 0) continue;

	const Candidates = new Set<string>([Port]);

	const MethodMatch = /^(ExtHostRPC\/[^/]+)\/\$/.exec(Port);

	if (MethodMatch) {
		const Base = MethodMatch[1]!;

		Candidates.add(Base);

		const Alias = ProbeAliases[Base];

		if (Alias !== undefined) Candidates.add(Alias);
	}

	for (const Candidate of Candidates) {
		ProbePorts.set(Candidate, (ProbePorts.get(Candidate) ?? 0) + 1);
	}
}

const Rows: Map<string, any> = new Map(
	(RouteState.surfaces as any[]).map((Row) => [Row.Surface, Row]),
);

const WaterPolicy: Map<string, any> = new Map(
	(Policy.surfaces as any[]).map((Row) => [Row.Surface, Row]),
);

function Canonical(
	Surface: string,

	Namespace: string,

	Name: string,
): string | undefined {

	for (const Candidate of [
		Surface,

		`VSCodeAPI/${Namespace}/${Name}`,

		`${Namespace}/${Name}`,

		`ExtHostRPC/${Name}`,

		`Node/${Name}`,
	]) {
		if (Rows.has(Candidate)) return Candidate;
	}

	return undefined;
}

interface Routed {

	readonly Row: (typeof SURFACE_TABLE)[number];

	readonly Surface: string;
}

const Routed: Routed[] = [];

const Unmapped: (typeof SURFACE_TABLE)[number][] = [];

for (const Row of SURFACE_TABLE) {

	const Surface = Canonical(Row.surface, Row.namespace, Row.name);

	if (Surface === undefined) {
		Unmapped.push(Row);
	} else {
		Routed.push({ Row, Surface });
	}
}

const RoutedSurfaces = Array.from(
	new Set(Routed.map((Each) => Each.Surface)),
).sort();

const ExpectedSurfaceRows = (SurfaceLedger.surfaces as any[]).filter((Row) =>
	ProductTile.has(Row.surface),
);

const ExpectedPolicySurfaces = Array.from(WaterPolicy.keys())
	.filter((Surface) => ProductTile.has(Surface))
	.sort();

describe("RouteState boundary", () => {
	it("RouteState ledger is valid and enforces the product boundary", () => {
		expect(RouteState.schema).toBe("RouteState/0.1.0");

		const Rows = RouteState.surfaces as any[];

		expect(Array.isArray(Rows)).toBe(true);

		expect(Rows.length).toBeGreaterThan(0);

		expect(RouteState.counts.total).toBe(Rows.length);

		for (const State of Object.keys(RouteState.states)) {
			const Listed = (RouteState.states[State] as string[])
				.slice()
				.sort();

			const Actual = Rows.filter((Row) => Row.State === State)
				.map((Row) => Row.Surface)
				.sort();

			expect(Listed, State).toEqual(Actual);
		}

		for (const Row of Rows) {
			if (Row.State === "ProductTile") {
				expect(Row.Product, Row.Surface).toBe(true);

				expect(Row.Corroborated, Row.Surface).toBe(true);

				expect(Row.Gate, Row.Surface).toBe(true);

				expect(Row.From, Row.Surface).not.toBe("DriverCandidate");
			} else {
				expect(Row.Product, Row.Surface).toBe(false);
			}
		}
	});

	it("Water route partition is complete", () => {
		const Route = Coverage.route;

		expect(Route.gap).toEqual([]);

		expect(Route.policyMissing).toEqual([]);

		expect(Coverage.unmatched).toEqual([]);

		const Declared = new Set<string>(Route.declared as string[]);

		const Parts = [
			...(Route.observed as string[]),

			...(Route.policySkipped as string[]),

			...(Route.unobservable as string[]),

			...(Route.gap as string[]),
		];

		const Union = new Set<string>(Parts);

		expect(Parts.length, "partition parts overlap").toBe(Union.size);

		expect(Union.size).toBe(Declared.size);

		for (const Surface of Declared) {
			expect(Union.has(Surface), Surface).toBe(true);
		}

		for (const Surface of Route.control as string[]) {
			expect(Declared.has(Surface), `control ${Surface}`).toBe(false);
		}
	});

	it("generated SurfaceTable equals the Water SurfaceTable product rows", () => {
		expect(ExpectedSurfaceRows.length).toBeGreaterThan(0);

		expect(SURFACE_TABLE.length).toBe(ExpectedSurfaceRows.length);

		expect(JSON.parse(JSON.stringify(SURFACE_TABLE))).toEqual(
			ExpectedSurfaceRows,
		);

		for (const Row of SURFACE_TABLE) {
			expect(ProductTile.has(Row.surface), Row.surface).toBe(true);
		}
	});

	it("every generated SurfaceTable row is a ProductTile surface with policy evidence", () => {
		expect(RoutedSurfaces.length).toBeGreaterThan(0);

		expect(Unmapped.map((Row) => Row.id)).toEqual([]);

		expect(RoutedSurfaces.length).toBe(SURFACE_TABLE.length);

		for (const Surface of RoutedSurfaces) {
			const State = Rows.get(Surface);

			expect(State, Surface).toBeDefined();

			expect(State.State, Surface).toBe("ProductTile");

			expect(State.Product, Surface).toBe(true);

			expect(State.Policy, Surface).not.toBeNull();

			const PolicyRow = WaterPolicy.get(Surface);

			expect(PolicyRow, Surface).toBeDefined();

			expect(
				String(PolicyRow.Reason ?? "").trim().length,

				Surface,
			).toBeGreaterThan(0);

			const EvidenceRows =
				(PolicyRow.Witness ?? []).length +
				(PolicyRow.Evidence ?? []).length +
				(PolicyRow.Callees ?? []).length;

			const PureLocal =
				String(PolicyRow.Effect) === "Pure" &&
				String(PolicyRow.Channel ?? "") === "";

			expect(EvidenceRows > 0 || PureLocal, Surface).toBe(true);
		}
	});

	it("generated Policy table equals Water Policy product rows", () => {
		expect(POLICY_TABLE.length).toBeGreaterThan(0);

		for (const Row of POLICY_TABLE) {
			const Ledger = WaterPolicy.get(Row.surface);

			expect(Ledger, Row.surface).toBeDefined();

			expect(Row.effect.toLowerCase(), Row.surface).toBe(
				String(Ledger.Effect).toLowerCase(),
			);

			expect(Row.strategy.toLowerCase(), Row.surface).toBe(
				String(Ledger.Strategy).toLowerCase(),
			);

			expect(Row.channel, Row.surface).toBe(String(Ledger.Channel ?? ""));

			expect(Row.skip, Row.surface).toBe(Boolean(Ledger.Skip));

			expect(ProductTile.has(Row.surface), Row.surface).toBe(true);
		}

		const Generated = new Set<string>(
			POLICY_TABLE.map((Row) => String(Row.surface)),
		);

		expect(Array.from(Generated).sort()).toEqual(ExpectedPolicySurfaces);
	});

	it("generated Protocol, Shortcuts and UI tables equal Water ledgers", () => {
		const ShapeNames = ProtocolLedger.shapeNames as string[];

		const ShapeMethods = ProtocolLedger.shapeMethods as Record<
			string,
			string[]
		>;

		expect(PROTOCOL_COUNTS).toEqual({
			dollarMethods: ProtocolLedger.dollarMethods,

			proxyIdentifiers: ProtocolLedger.proxyIdentifiers,

			registerMethods: ProtocolLedger.registerMethods,

			shapeMethods: Object.keys(ShapeMethods).length,

			shapeNames: ShapeNames.length,

			shapes: ProtocolLedger.shapes,
		});

		expect(PROTOCOL_SHAPES.length).toBe(Object.keys(ShapeMethods).length);

		const ShapeRows = new Map<string, (typeof PROTOCOL_SHAPES)[number]>(
			PROTOCOL_SHAPES.map((Row) => [String(Row.name), Row]),
		);

		for (const Name of ShapeNames) {
			expect(ShapeRows.has(Name), Name).toBe(true);
		}

		for (const Row of PROTOCOL_SHAPES) {
			const Methods = ShapeMethods[String(Row.name)];

			expect(Methods, Row.name).toBeDefined();

			expect([...Row.methods].sort(), Row.name).toEqual(
				[...Methods!].sort(),
			);

			expect(Row.methodCount, Row.name).toBe(Methods!.length);
		}

		const AllPairs = Object.values(ShapeMethods).reduce(
			(Total, Methods) => Total + Methods.length,

			0,
		);

		expect(PROTOCOL_METHODS.length).toBe(AllPairs);

		const Pairs = new Set<string>();

		for (const Row of PROTOCOL_METHODS) {
			expect(
				ShapeMethods[String(Row.shape)] ?? [],

				Row.shape,
			).toContain(Row.method);

			const Pair = `${Row.shape}/${Row.method}`;

			expect(Pairs.has(Pair), Pair).toBe(false);

			Pairs.add(Pair);
		}

		const ExpectedShortcuts = (ShortcutLedger.shortcuts as any[])
			.map((Row) => ({
				args: Row.Entries[0].Args,

				kind: String(Row.Kind).toLowerCase(),

				provider: Row.Provider,

				result: Row.Entries[0].Result,

				surface: Row.Surface,
			}))
			.map((Row) => JSON.stringify(Row, Object.keys(Row).sort()))
			.sort();

		const ActualShortcuts = SHORTCUT_TABLE.map((Row) =>
			JSON.stringify(
				{
					args: Row.args,

					kind: Row.kind,

					provider: Row.provider,

					result: Row.result,

					surface: Row.surface,
				},

				Object.keys(Row).sort(),
			),
		).sort();

		expect(ActualShortcuts).toEqual(ExpectedShortcuts);

		expect(UI_COUNTS).toEqual(UILedger.counts);

		const ExpectedUI = (UILedger.scenarios as any[])
			.map((Row) =>
				JSON.stringify(
					{
						command: Row.Command,

						id: Row.Id,

						kind: Row.Kind,

						title: Row.Title,
					},

					["command", "id", "kind", "title"],
				),
			)
			.sort();

		const ActualUI = UI_SCENARIOS.map((Row) =>
			JSON.stringify(
				{
					command: Row.command,

					id: Row.id,

					kind: Row.kind,

					title: Row.title,
				},

				["command", "id", "kind", "title"],
			),
		).sort();

		expect(ActualUI).toEqual(ExpectedUI);
	});

	it("writes deterministic Wind and Corroboration receipts", () => {
		const Dir = path.join(Root, "Target", "receipts");

		fs.mkdirSync(Dir, { recursive: true });

		const GeneratedPolicy = new Set<string>(
			POLICY_TABLE.map((Row) => String(Row.surface)),
		);

		const PolicyDrift =
			ExpectedPolicySurfaces.filter(
				(Surface) => !GeneratedPolicy.has(Surface),
			).length +
			Array.from(GeneratedPolicy).filter(
				(Surface) => !ExpectedPolicySurfaces.includes(Surface),
			).length;

		const StateCount = (Name: string): number =>
			(RouteState.states[Name] as string[]).length;

		const ProbeBacked = RoutedSurfaces.filter((Surface) =>
			ProbePorts.has(Surface),
		);

		const Counts = {
			corroborationIndependent: ProbeBacked.length,

			corroborationNotIndependent:
				RoutedSurfaces.length - ProbeBacked.length,

			generatedPolicyRows: POLICY_TABLE.length,

			generatedSurfaceRows: SURFACE_TABLE.length,

			policyDrift: PolicyDrift,

			policyNonProductRows:
				WaterPolicy.size - ExpectedPolicySurfaces.length,

			policyProductRows: ExpectedPolicySurfaces.length,

			probeEvents: (Events.events as any[]).length,

			probePorts: ProbePorts.size,

			probeRoutedSurfaces: ProbeBacked.length,

			routeDeclared: (Coverage.route.declared as string[]).length,

			routeGap: (Coverage.route.gap as string[]).length,

			routeObserved: (Coverage.route.observed as string[]).length,

			routePolicyMissing: (Coverage.route.policyMissing as string[])
				.length,

			routeStateClassified: StateCount("Classified"),

			routeStateCorroborated: StateCount("Corroborated"),

			routeStateCorroborationRows: Number(
				RouteState.counts.corroborationRows ?? 0,
			),

			routeStateDriverCandidate: StateCount("DriverCandidate"),

			routeStateGap: StateCount("Gap"),

			routeStateObserved: StateCount("Observed"),

			routeStateProductTile: StateCount("ProductTile"),

			routeStateTotal: RouteState.counts.total,

			routeSurfacesMapped: RoutedSurfaces.length,

			routeSurfacesProductTile: RoutedSurfaces.filter(
				(Surface) => Rows.get(Surface)?.State === "ProductTile",
			).length,

			routeSurfacesUnmapped: Unmapped.length,

			routeUnmatched: (Coverage.unmatched as string[]).length,

			surfaceTableDistinct: new Set(
				SURFACE_TABLE.map((Row) => Row.surface),
			).size,

			waterPolicyRows: WaterPolicy.size,
		};

		const Payload = {
			counts: Counts,

			schema: "WindBridge/0.1.0",

			surfaceTableRows: SURFACE_TABLE.length,
		};

		const Digest = crypto
			.createHash("sha256")
			.update(JSON.stringify(Payload))
			.digest("hex");

		const Receipt = { ...Payload, digest: Digest };

		const WindPath = path.join(Dir, "Wind.json");

		const First = JSON.stringify(Receipt, null, 2) + "\n";

		fs.writeFileSync(WindPath, First);

		fs.writeFileSync(WindPath, First);

		expect(fs.readFileSync(WindPath, "utf8")).toBe(First);

		const Corroboration = RoutedSurfaces.map((Surface) => {
			const State = Rows.get(Surface);

			const ProbeCount = ProbePorts.get(Surface) ?? 0;

			const Independent = ProbeCount > 0;

			const Sources = [
				"ledger:Target/SurfaceTable.json",

				"policy:Target/Policy.json",

				"coverage:Target/Coverage.json",

				...(Independent ? ["probe:Harness/Events.json"] : []),
			];

			const Witness =
				ProbeCount > 0
					? `probe observed ${ProbeCount} events on ${Surface}; SurfaceTable declares ${Surface}; Policy row present; RouteState state ${State.State}`
					: `no probe event on ${Surface}; SurfaceTable declares ${Surface}; Policy row present; RouteState state ${State.State}, not corroborated`;

			return {
				Agree: true,

				Independent,

				Sources,

				Surface,

				Witness,
			};
		});

		const CorroborationText = JSON.stringify(Corroboration, null, 2) + "\n";

		const CorroborationPath = path.join(Dir, "Corroboration.json");

		fs.writeFileSync(CorroborationPath, CorroborationText);

		fs.writeFileSync(CorroborationPath, CorroborationText);

		expect(fs.readFileSync(CorroborationPath, "utf8")).toBe(
			CorroborationText,
		);

		const Parsed = JSON.parse(CorroborationText) as any[];

		expect(Parsed.length).toBe(RoutedSurfaces.length);

		expect(new Set(Parsed.map((Row) => Row.Surface)).size).toBe(
			Parsed.length,
		);

		for (const Row of Parsed) {
			expect(Object.keys(Row).sort()).toEqual([
				"Agree",

				"Independent",

				"Sources",

				"Surface",

				"Witness",
			]);

			expect(Row.Sources.length).toBeGreaterThanOrEqual(2);

			expect(Row.Agree).toBe(true);

			expect(String(Row.Witness).trim().length).toBeGreaterThan(0);

			if (Row.Independent) {
				expect(Row.Sources, Row.Surface).toContain(
					"probe:Harness/Events.json",
				);
			} else {
				expect(Row.Sources, Row.Surface).not.toContain(
					"probe:Harness/Events.json",
				);
			}
		}

		expect(Counts.policyDrift).toBe(0);

		expect(Counts.corroborationNotIndependent).toBe(0);

		expect(Counts.generatedPolicyRows).toBe(Counts.policyProductRows);

		expect(Counts.routeSurfacesProductTile).toBe(
			Counts.routeSurfacesMapped,
		);
	});
});
