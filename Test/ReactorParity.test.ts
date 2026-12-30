/**
 * # Wind/Test/ReactorParity.test.ts: Wind TS parity with the Rust reactor tables and error frames.
 *
 * @module Test/ReactorParity
 *
 * ## Contract
 *
 * - `generated transport manifest counts agree with its rows`: `ENTRY_COUNT`
 *   and `CHANNEL_COUNT` in
 *   `Element/Mountain/Configuration/Generated/Transport/Manifest.rs` equal the
 *   packed `ENTRY_COLUMNS`/`CHANNEL_COLUMNS` ID column lengths, and entry and
 *   channel IDs are unique.
 * - `manifest carries every ReactorProviders reverse protocol request`:
 *   the `Reverse/ExtHost.../Request` rows the Rust provider catalog derives its
 *   non-ProviderType protocols from are present in the generated entry IDs.
 * - `Channel and SkyEvent mirrors agree with Common`: the generated Wind
 *   mirrors carry exactly the wires declared by `Common`'s `Channel.rs` and
 *   `SkyEvent.rs`.
 * - `ChannelRouteMap mirrors Common Route tables`: alias, predicate, tier and
 *   swallow rows equal `Common/.../Channel/Route/*.rs` (the same agreement
 *   Rust's `RouteMirrorAgrees` asserts from the other side).
 * - `ReactorCommands descriptor wires are error-classified`: every one of the
 *   twelve descriptor wires (`file:cloneFile`, `file:copy`, `file:delete`,
 *   `file:exists`, `file:mkdir`, `file:move`, `file:readFile`, `file:readdir`,
 *   `file:realpath`, `file:rename`, `file:stat`, `file:writeFile`) has its
 *   command in `FileSystemThrowCommands`, so a filesystem error keeps its VS
 *   Code token on the channel path.
 * - `coverage gap strings parse into typed errors`: `ParseCoverageUnavailable`
 *   reads every field of Mountain's `IPC coverage unavailable: ...` text, and
 *   `TauriMainProcessService` surfaces it as `CoverageUnavailableError` while
 *   ordinary filesystem errors still become VS Code file-system errors.
 * - `Route validator accepts headless Workbench=None compile flavours`: a
 *   `Workbench=None` route may compile `ExtensionHost` (matching Mountain's
 *   `Route::Resolution::Validate`), while a windowed `ExtensionHost=None` route
 *   still refuses it.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Reads the Rust/Common sibling files and mocks Tauri invoke; no Mountain or
 *   Cocoon process is started.
 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

import { ValidateRoute } from "../Source/Configuration/Route.js";

import Channel from "../Source/IPC/Channel.js";

import {
	ChannelRouteAlias,
	ChannelRouteSwallow,
	ChannelRouteTier,
	RoutePredicatePrefixes,
} from "../Source/IPC/ChannelRouteMap.js";

import {
	CoverageUnavailableError,
	CoverageUnavailableOf,
	ParseCoverageUnavailable,
} from "../Source/IPC/CoverageUnavailable.js";

import SkyEvent from "../Source/IPC/SkyEvent.js";

import { TauriMainProcessService } from "../Source/Service/TauriMainProcessService.js";

import FileSystemThrowCommands from "../Source/Service/TauriMainProcessService/Channel/FileSystemThrowCommands.js";

const Here = path.dirname(fileURLToPath(import.meta.url));

const Wind = path.resolve(Here, "..");

const Element = path.resolve(Wind, "..");

const CommonIPC = path.join(
	Element,

	"Common/Configuration/Source/Workbench/IPC",
);

const RouteTables = path.join(CommonIPC, "Channel/Route");

const MountainManifest = path.join(
	Element,

	"Mountain/Configuration/Generated/Transport/Manifest.rs",
);

const CoverageText =
	"IPC coverage unavailable: method='file:move' route=Unavailable requested=Native fell_back=true reason='No native handler for the file wire' confidence=Low channel=known:FileMove claim=file.move generated_gap=none priority=Normal flags=0x1A gap_total=7";

afterEach(() => {
	delete (globalThis as any).window;

	vi.restoreAllMocks();
});

function ConstBody(File: string): string {
	const Source = fs.readFileSync(File, "utf8");

	const At = Source.indexOf("pub const Const");

	return At < 0 ? "" : Source.slice(At);
}

function Pairs(File: string): [string, string][] {
	return Array.from(
		ConstBody(File).matchAll(/\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/g),

		(Match) => [Match[1]!, Match[2]!],
	);
}

function Sorted(Values: Iterable<string>): string[] {
	return [...Values].sort();
}

function Count(Rust: string, Name: string): number {
	return Number(
		new RegExp(`pub const ${Name}: usize = (\\d+)usize;`).exec(Rust)?.[1],
	);
}

function PackedStrings(Rust: string): string[] {
	const At = Rust.indexOf("const STRINGS: &[&str] = &[");

	if (At < 0) return [];

	const End = Rust.indexOf("\n];", At);

	const Body = Rust.slice(At, End);

	return Array.from(
		Body.matchAll(/"((?:[^"\\]|\\.)*)"/g),
		(Match) => JSON.parse(`"${Match[1]!}"`) as string,
	);
}

function PackedColumn(Rust: string, Table: string, Column: string): string[] {
	const Start = Rust.indexOf(`pub const ${Table}:`);

	if (Start < 0) return [];

	const End = Rust.indexOf("\n};", Start);

	const Body = Rust.slice(Start, End);

	const Match = new RegExp(
		`\\n\\s*${Column}:\\s*&\\[([\\s\\S]*?)\\],`,
	).exec(Body);

	if (!Match) return [];

	const Strings = PackedStrings(Rust);

	return Match[1]!
		.split(",")
		.map((Each) => Each.trim())
		.filter(Boolean)
		.map((Each) => Strings[Number(Each)] ?? "");
}

function EntryIDs(Rust: string): string[] {
	return PackedColumn(Rust, "ENTRY_COLUMNS", "ID");
}

function ChannelIDs(Rust: string): string[] {
	return PackedColumn(Rust, "CHANNEL_COLUMNS", "ID");
}

describe("Wind reactor parity", () => {
	it("generated transport manifest counts agree with its rows", () => {
		const Rust = fs.readFileSync(MountainManifest, "utf8");

		const Entries = EntryIDs(Rust);

		const Channels = ChannelIDs(Rust);

		expect(Entries.length).toBe(Count(Rust, "ENTRY_COUNT"));

		expect(Channels.length).toBe(Count(Rust, "CHANNEL_COUNT"));

		expect(new Set(Entries).size).toBe(Entries.length);

		expect(new Set(Channels).size).toBe(Channels.length);
	});

	it("manifest carries every ReactorProviders reverse protocol request", () => {
		const IDs = new Set(
			EntryIDs(fs.readFileSync(MountainManifest, "utf8")),
		);

		const Protocols = fs.readFileSync(
			path.join(
				Element,

				"Mountain/Configuration/Source/Environment/Language/ReactorProviders/Providers/Protocols.rs",
			),

			"utf8",
		);

		const At = Protocols.indexOf("const Provider_Reverse_Request_Wires");

		const Wires = Array.from(
			Protocols.slice(At, Protocols.indexOf("];", At)).matchAll(
				/"([^"]+)"/g,
			),

			(Match) => Match[1]!,
		);

		expect(Wires).toContain("ExtHostAiSettingsSearch$startSearch");

		for (const Wire of Wires) {
			expect(IDs.has(`Reverse/${Wire}/Request`), Wire).toBe(true);
		}
	});

	it("Channel and SkyEvent mirrors agree with Common", () => {
		expect(
			Sorted(
				Array.from(
					fs
						.readFileSync(
							path.join(CommonIPC, "Channel.rs"),

							"utf8",
						)
						.matchAll(/^\s*[A-Za-z0-9_]+\s*=>\s*"([^"]+)"/gm),

					(Match) => Match[1]!,
				),
			),
		).toEqual(Sorted(Object.values(Channel) as string[]));

		expect(
			Sorted(
				Array.from(
					fs
						.readFileSync(
							path.join(CommonIPC, "SkyEvent.rs"),

							"utf8",
						)
						.matchAll(
							/^\s*[A-Za-z0-9_]+\s*=>\s*"(sky:\/\/[^"]+)"/gm,
						),

					(Match) => Match[1]!,
				),
			),
		).toEqual(Sorted(Object.values(SkyEvent) as string[]));
	});

	it("ChannelRouteMap mirrors Common Route tables", () => {
		expect(
			Object.fromEntries(Pairs(path.join(RouteTables, "Alias.rs"))),
		).toEqual(ChannelRouteAlias);

		const Predicates = Array.from(
			ConstBody(path.join(RouteTables, "Predicate.rs")).matchAll(
				/"([^"]+)"/g,
			),

			(Match) => Match[1]!,
		);

		expect([...RoutePredicatePrefixes].sort()).toEqual(Predicates.sort());

		expect(
			Object.fromEntries(Pairs(path.join(RouteTables, "Tier.rs"))),
		).toEqual(ChannelRouteTier);

		const SortTriples = (
			Rows: readonly (readonly [string, string, string])[],
		): string[] => Rows.map((Row) => Row.join("|")).sort();

		expect(SortTriples(ChannelRouteSwallow)).toEqual(
			SortTriples(
				((File: string): [string, string, string][] => {
					return Array.from(
						ConstBody(File).matchAll(
							/\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/g,
						),

						(Match) => [Match[1]!, Match[2]!, Match[3]!],
					);
				})(path.join(RouteTables, "Swallow.rs")),
			),
		);
	});

	it("ReactorCommands descriptor wires are error-classified", () => {
		for (const Command of [
			"cloneFile",

			"copy",

			"delete",

			"exists",

			"mkdir",

			"move",

			"readFile",

			"readdir",

			"realpath",

			"rename",

			"stat",

			"writeFile",
		]) {
			expect(FileSystemThrowCommands.has(Command), Command).toBe(true);
		}
	});

	it("coverage gap strings parse into typed errors", async () => {
		expect(ParseCoverageUnavailable(CoverageText)).toEqual({
			Channel: "known:FileMove",

			Claim: "file.move",

			Confidence: "Low",

			FellBack: true,

			Flags: 0x1a,

			GapTotal: 7,

			GeneratedGap: "none",

			Method: "file:move",

			Priority: "Normal",

			Reason: "No native handler for the file wire",

			Requested: "Native",

			Route: "Unavailable",
		});

		expect(ParseCoverageUnavailable("ordinary failure")).toBeNull();

		expect(
			ParseCoverageUnavailable(CoverageText.replace(" gap_total=7", "")),
		).toBeNull();

		expect(CoverageUnavailableOf(new Error("other"))).toBeNull();

		const Prefixed = CoverageUnavailableOf(
			new Error(`Renderer:Remote:-32000:${CoverageText}`),
		);

		expect(Prefixed).toBeInstanceOf(CoverageUnavailableError);

		expect(Prefixed?.Method).toBe("file:move");

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async () => {
						throw CoverageText;
					}),
				},
			},
		};

		const Failure = await new TauriMainProcessService(1)
			.getChannel("localFilesystem")
			.call("move", ["/a", "/b"])
			.catch((Error: unknown) => Error);

		expect(Failure).toBeInstanceOf(CoverageUnavailableError);

		const Typed = Failure as CoverageUnavailableError;

		expect(Typed._tag).toBe("CoverageUnavailableError");

		expect(Typed.message).toBe(CoverageText);

		expect(Typed.Route).toBe("Unavailable");

		expect(Typed.Requested).toBe("Native");

		expect(Typed.FellBack).toBe(true);

		expect(Typed.Flags).toBe(0x1a);

		expect(Typed.GapTotal).toBe(7);

		(globalThis as any).window = {
			__TAURI__: {
				core: {
					invoke: vi.fn(async () => {
						throw "No such file or directory (os error 2)";
					}),
				},
			},
		};

		const FileFailure = await new TauriMainProcessService(1)
			.getChannel("localFilesystem")
			.call("move", ["/a", "/b"])
			.catch((Error: unknown) => Error);

		expect(FileFailure).toBeInstanceOf(Error);

		expect((FileFailure as any).code).toBe("FileNotFound");

		expect((FileFailure as any).fileOperationResult).toBe(1);
	});

	it("Route validator accepts headless Workbench=None compile flavours", () => {
		const Headless = {
			Compile: ["ExtensionHost"],

			ExtensionHost: "None",

			Shell: "Node",

			Transport: "None",

			Workbench: "None",
		} as const;

		expect(ValidateRoute(Headless as any)).toEqual([]);

		expect(
			ValidateRoute({
				...Headless,

				Transport: "WebSocketDirect",
			} as any),
		).toEqual([]);

		expect(
			ValidateRoute({
				Compile: ["Static", "ExtensionHost"],

				ExtensionHost: "None",

				Shell: "Tauri",

				Transport: "TauriChannel",

				Workbench: "Static",
			} as any).join(" "),
		).toContain(
			"ExtensionHost=None forbids Compile including ExtensionHost",
		);
	});
});
