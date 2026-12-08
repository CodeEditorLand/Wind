/**
 * @module Codegen/RunCodegen
 * @description
 * Top-level orchestrator. Runs the command-catalogue pipeline end-to-end:
 *
 *   1. Walk the VS Code source tree (`Dependency/Microsoft/
 *      Dependency/Editor/src/`) via `WalkSourceTree`.
 *   2. Stream files through `IterateCommandRegistrations` to yield
 *      one `CommandRegistrationRecord` per registration site.
 *   3. Emit `<Wind>/Source/Effect/Generated/CommandCatalog.ts` via
 *      `EmitCommandCatalog`.
 *
 * Service-schema and bridge-shape emission were removed: their consumers
 * no longer exist in Wind, and the command catalogue is the only generated
 * artifact with a live reader. Service identity knowledge belongs in
 * Maintain, not in a per-Element generator.
 *
 * The orchestrator never throws - every error path returns a
 * `CodegenProblem` so the caller can surface a clean exit code.
 * @category Orchestration
 */

import { existsSync } from "node:fs";

import { EmitCommandCatalog } from "./Emit/EmitCommandCatalog.js";
import { IterateCommandRegistrations } from "./Extract/IterateCommandRegistrations.js";
import type { CodegenProblem } from "./Type/CodegenProblem.js";
import type { CommandRegistrationRecord } from "./Type/CommandRegistrationRecord.js";
import { WalkSourceTree } from "./Walk/SourceTreeWalker.js";

export interface RunCodegenOptions {
	readonly SourceRoot: string;

	readonly OutputRoot: string;

	readonly Log?: (message: string) => void;
}

export interface RunCodegenSummary {
	readonly CommandCatalogPath: string;

	readonly CommandsEmitted: number;

	readonly Failures: ReadonlyArray<CodegenProblem>;

	readonly DurationMilliseconds: number;
}

const DefaultLog = (message: string): void => {
	// eslint-disable-next-line no-console
	console.log(`[Wind/Codegen] ${message}`);
};

export const RunCodegen = async (
	options: RunCodegenOptions,
): Promise<RunCodegenSummary | CodegenProblem> => {
	const Log = options.Log ?? DefaultLog;

	const Started = performance.now();

	if (!existsSync(options.SourceRoot)) {
		return {
			_tag: "CodegenSourceTreeMissing",

			path: options.SourceRoot,
		};
	}

	Log(`source root: ${options.SourceRoot}`);

	Log(`output root: ${options.OutputRoot}`);

	const Files = WalkSourceTree({
		Root: options.SourceRoot,
		IncludeExtensions: [".ts"],
		ExcludeSegments: [],
	});

	const Records: CommandRegistrationRecord[] = [];

	const Failures: CodegenProblem[] = [];

	for await (const Record of IterateCommandRegistrations(Files)) {
		Records.push(Record);
	}

	Log(`discovered ${Records.length} command registrations`);

	const CatalogResult = await EmitCommandCatalog({
		Records,
		OutputRoot: options.OutputRoot,
	});

	if ("_tag" in CatalogResult) {
		Failures.push(CatalogResult);

		return CatalogResult;
	}

	Log(
		`command catalog: ${CatalogResult.OutputPath} (${CatalogResult.Entries} entries, ${CatalogResult.Bytes}B)`,
	);

	const Elapsed = Math.round(performance.now() - Started);

	Log(`done in ${Elapsed}ms`);

	return {
		CommandCatalogPath: CatalogResult.OutputPath,

		CommandsEmitted: CatalogResult.Entries,

		Failures,

		DurationMilliseconds: Elapsed,
	};
};

export default RunCodegen;
