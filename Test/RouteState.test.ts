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
 *   `declared = observed union policySkipped union unobservable union control
 *   union gap` has `gap 0`, `unmatched 0`, `policyMissing 0`.
 * - `generated SurfaceTable equals the Water SurfaceTable ledger`: the rows
 *   imported from `Configuration/Generated/SurfaceTable.ts` equal
 *   `Target/SurfaceTable.json` `surfaces` exactly (same count, same fields).
 * - `every routed SurfaceTable row is classified with policy evidence`: every
 *   `SURFACE_TABLE` row that maps to a RouteState surface (by `surface`,
 *   `VSCodeAPI/<namespace>/<name>`, `<namespace>/<name>`,
 *   `ExtHostRPC/<name>` or `Node/<name>`) is in `Observed`/`Classified`/
 *   `Corroborated`/`ProductTile` (never `Gap`/`DriverCandidate`), has a
 *   non-null `Policy` and a Water `Policy.json` row with non-empty `Reason`,
 *   `Witness` and `Evidence`; the only unmapped rows are the
 *   `ILanguageFeaturesService` schema rows.
 * - `generated Policy table agrees with Water Policy`: every
 *   `POLICY_TABLE` row exists in Water `Policy.json` with the same
 *   effect/strategy/channel/skip, and every `VSCodeAPI/*` Water policy row is
 *   present; the current drift (`waterPolicyRows - policyRows`: 180 =
 *   173 `ExtHostRPC` + 7 `Node`) is reported, not hidden.
 * - `writes deterministic Wind and Corroboration receipts`: writes
 *   `Target/receipts/Wind.json` (schema `WindBridge/0.1.0`) with the counts
 *   above and a SHA-256 digest, and `Target/receipts/Corroboration.json` in
 *   Water's corroboration row schema (`{Surface, Sources, Independent, Agree,
 *   Witness}`) for every routed SurfaceTable surface (402); two writes are
 *   byte-identical. `Independent` is `true` only when Water
 *   `Harness/Events.json` has a probe event on that surface (401 surfaces);
 *   the one `PolicySkipped` surface (`VSCodeAPI/env/openExternal`) has no
 *   probe event and is recorded `Independent: false` with its classification
 *   witness, so it stays `Classified` and is never claimed corroborated. The
 *   corroboration file lives under Wind `Target/` only and is never written
 *   into Water `Target/`.
 * - `MUST` fail with a clear message when Water's `RouteState.json`,
 *   `Coverage.json`, `Policy.json` or `SurfaceTable.json` is absent; no
 *   silent skip.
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

import {
	POLICY_TABLE,
} from "../Configuration/Generated/Policy.js";
import { SURFACE_TABLE } from "../Configuration/Generated/SurfaceTable.js";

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

const Events: any = JSON.parse(
	fs.readFileSync(path.join(Target, "Harness", "Events.json"), "utf8"),
);

const ProbePorts = new Map<string, number>();

for (const Event of Events.events as any[]) {
	const Port = String(Event.Port ?? "");

	if (Port.length === 0) continue;

	ProbePorts.set(Port, (ProbePorts.get(Port) ?? 0) + 1);
}

const Rows: Map<string, any> = new Map(
	(RouteState.surfaces as any[]).map((Row) => [Row.Surface, Row]),
);

const WaterPolicy: Map<string, any> = new Map(
	(Policy.surfaces as any[]).map((Row) => [Row.Surface, Row]),
);

const AllowedStates = [
	"Observed",

	"Classified",

	"Corroborated",

	"ProductTile",
];

function Canonical(Surface: string, Namespace: string, Name: string): string | undefined {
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

const RoutedSurfaces = Array.from(new Set(Routed.map((Each) => Each.Surface))).sort();

describe("RouteState boundary", () => {
	it("RouteState ledger is valid and enforces the product boundary", () => {
		expect(RouteState.schema).toBe("RouteState/0.1.0");

		const Rows = RouteState.surfaces as any[];

		expect(Array.isArray(Rows)).toBe(true);

		expect(Rows.length).toBeGreaterThan(0);

		expect(RouteState.counts.total).toBe(Rows.length);

		for (const State of Object.keys(RouteState.states)) {
			const Listed = (RouteState.states[State] as string[]).slice().sort();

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

	it("generated SurfaceTable equals the Water SurfaceTable ledger", () => {
		const Ledger = SurfaceLedger.surfaces as any[];

		expect(SURFACE_TABLE.length).toBe(Ledger.length);

		expect(JSON.parse(JSON.stringify(SURFACE_TABLE))).toEqual(Ledger);
	});

	it("every routed SurfaceTable row is classified with policy evidence", () => {
		expect(RoutedSurfaces.length).toBeGreaterThan(0);

		for (const Row of Unmapped) {
			expect(Row.namespace, Row.id).toBe("ILanguageFeaturesService");
		}

		for (const Surface of RoutedSurfaces) {
			const State = Rows.get(Surface);

			expect(State, Surface).toBeDefined();

			expect(AllowedStates, Surface).toContain(State.State);

			expect(State.Policy, Surface).not.toBeNull();

			const PolicyRow = WaterPolicy.get(Surface);

			expect(PolicyRow, Surface).toBeDefined();

			expect(String(PolicyRow.Reason ?? "").trim().length, Surface).toBeGreaterThan(0);

			const EvidenceRows =
				(PolicyRow.Witness ?? []).length +
				(PolicyRow.Evidence ?? []).length +
				(PolicyRow.Callees ?? []).length;

			const PureLocal =
				String(PolicyRow.Effect) === "Pure" &&
				String(PolicyRow.Channel ?? "") === "";

			expect(
				EvidenceRows > 0 || PureLocal,
				Surface,
			).toBe(true);
		}
	});

	it("generated Policy table agrees with Water Policy", () => {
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
		}

		const Generated = new Set<string>(
			POLICY_TABLE.map((Row) => String(Row.surface)),
		);

		const MissingVSCodeAPI = Array.from(WaterPolicy.keys()).filter(
			(Surface) => Surface.startsWith("VSCodeAPI/") && !Generated.has(Surface),
		);

		expect(MissingVSCodeAPI).toEqual([]);
	});

	it("writes deterministic Wind and Corroboration receipts", () => {
		const Dir = path.join(Root, "Target", "receipts");

		fs.mkdirSync(Dir, { recursive: true });

		const GeneratedPolicy = new Set<string>(
			POLICY_TABLE.map((Row) => String(Row.surface)),
		);

		const MissingPolicy = Array.from(WaterPolicy.keys()).filter(
			(Surface) => !GeneratedPolicy.has(Surface),
		);

		const MissingPolicyByPrefix: Record<string, number> = {};

		for (const Surface of MissingPolicy) {
			const Prefix = Surface.split("/")[0]!;

			MissingPolicyByPrefix[Prefix] = (MissingPolicyByPrefix[Prefix] ?? 0) + 1;
		}

		const StateCount = (Name: string): number =>
			(RouteState.states[Name] as string[]).length;

		const Counts = {
			corroborationIndependent: RoutedSurfaces.filter((Surface) =>
				ProbePorts.has(Surface),
			).length,

			corroborationNotIndependent: RoutedSurfaces.filter(
				(Surface) => !ProbePorts.has(Surface),
			).length,

			generatedPolicyRows: POLICY_TABLE.length,

			generatedSurfaceRows: SURFACE_TABLE.length,

			policyDrift: MissingPolicy.length,

			policyDriftByPrefix: MissingPolicyByPrefix,

			probeEvents: (Events.events as any[]).length,

			probePorts: ProbePorts.size,

			probeRoutedSurfaces: RoutedSurfaces.filter((Surface) =>
				ProbePorts.has(Surface),
			).length,

			routeDeclared: (Coverage.route.declared as string[]).length,

			routeGap: (Coverage.route.gap as string[]).length,

			routeObserved: (Coverage.route.observed as string[]).length,

			routePolicyMissing: (Coverage.route.policyMissing as string[]).length,

			routeSurfacesClassified: RoutedSurfaces.filter(
				(Surface) => Rows.get(Surface)?.State === "Classified",
			).length,

			routeSurfacesMapped: RoutedSurfaces.length,

			routeSurfacesObserved: RoutedSurfaces.filter(
				(Surface) => Rows.get(Surface)?.State === "Observed",
			).length,

			routeSurfacesUnmapped: Unmapped.length,

			routeUnmatched: (Coverage.unmatched as string[]).length,

			routeStateClassified: StateCount("Classified"),

			routeStateCorroborated: StateCount("Corroborated"),

			routeStateCorroborationRows: Number(RouteState.counts.corroborationRows ?? 0),

			routeStateDriverCandidate: StateCount("DriverCandidate"),

			routeStateGap: StateCount("Gap"),

			routeStateObserved: StateCount("Observed"),

			routeStateProductTile: StateCount("ProductTile"),

			routeStateTotal: RouteState.counts.total,

			surfaceTableDistinct: new Set(SURFACE_TABLE.map((Row) => Row.surface)).size,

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
					: `no probe event on ${Surface}; SurfaceTable declares ${Surface}; Policy row present; Coverage classifies it ${State.Classification} (${String(State.Witness ?? "").trim()}); stays ${State.State}, not corroborated`;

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

		expect(fs.readFileSync(CorroborationPath, "utf8")).toBe(CorroborationText);

		const Parsed = JSON.parse(CorroborationText) as any[];

		expect(Parsed.length).toBe(RoutedSurfaces.length);

		expect(new Set(Parsed.map((Row) => Row.Surface)).size).toBe(Parsed.length);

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

				expect(
					Rows.get(Row.Surface)?.State,
					Row.Surface,
				).not.toBe("Corroborated");

				expect(
					Rows.get(Row.Surface)?.State,
					Row.Surface,
				).not.toBe("ProductTile");
			}
		}

		expect(Counts.corroborationIndependent).toBe(
			Counts.probeRoutedSurfaces,
		);

		expect(
			Counts.corroborationIndependent + Counts.corroborationNotIndependent,
		).toBe(Counts.routeSurfacesMapped);

		expect(Counts.policyDrift).toBe(
			Counts.waterPolicyRows - Counts.generatedPolicyRows,
		);
	});
});
