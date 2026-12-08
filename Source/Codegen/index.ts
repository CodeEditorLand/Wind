/**
 * @module Codegen
 * @description
 * Public surface of the Wind codegen pipeline. Reads VS Code's
 * `src/vs/**.ts` source tree and emits the command catalogue that the
 * selected diagnostic construction consumes.
 *
 * Service-schema and bridge-shape generation were removed with their
 * consumers; service identity knowledge belongs in Maintain, where it can
 * be derived once instead of per Element.
 *
 * Top-level entry: `RunCodegen({ SourceRoot, OutputRoot })`. The
 * `Codegen.ts` script is the runnable shell `prepublishOnly.sh`
 * invokes; library callers (e.g. tests, IDE tooling) prefer
 * `RunCodegen` directly so they can pass an in-memory `Log`
 * callback.
 * @category Public
 */

export { RunCodegen } from "./RunCodegen.js";

export type { RunCodegenOptions, RunCodegenSummary } from "./RunCodegen.js";

export { WalkSourceTree } from "./Walk/SourceTreeWalker.js";

export type {
	SourceFile,
	SourceTreeWalkerOptions,
} from "./Walk/SourceTreeWalker.js";

export { IterateCommandRegistrations } from "./Extract/IterateCommandRegistrations.js";

export { EmitCommandCatalog } from "./Emit/EmitCommandCatalog.js";

export type {
	EmitCommandCatalogOptions,
	EmitCommandCatalogOutcome,
	CommandCatalogEntryEmit,
} from "./Emit/EmitCommandCatalog.js";

export type { CodegenProblem } from "./Type/CodegenProblem.js";

export type { CommandRegistrationRecord } from "./Type/CommandRegistrationRecord.js";
