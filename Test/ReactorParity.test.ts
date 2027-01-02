/**
 * # Wind/Test/ReactorParity.test.ts: Wind TS parity with the Rust reactor tables and error frames.
 *
 * @module Test/ReactorParity
 *
 * ## Contract
 *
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
 * - Runtime behaviour with a mocked Tauri invoke; no Mountain or Cocoon process
 *   is started. Rust table / Common channel parity is owned by the generation
 *   owners and their freshness validators, not by a test source scan.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { ValidateRoute } from "../Source/Configuration/Route.js";
import {
	CoverageUnavailableError,
	CoverageUnavailableOf,
	ParseCoverageUnavailable,
} from "../Source/IPC/CoverageUnavailable.js";
import { TauriMainProcessService } from "../Source/Service/TauriMainProcessService.js";
import FileSystemThrowCommands from "../Source/Service/TauriMainProcessService/Channel/FileSystemThrowCommands.js";

const CoverageText =
	"IPC coverage unavailable: method='file:move' route=Unavailable requested=Native fell_back=true reason='No native handler for the file wire' confidence=Low channel=known:FileMove claim=file.move generated_gap=none priority=Normal flags=0x1A gap_total=7";

afterEach(() => {
	delete (globalThis as any).window;

	vi.restoreAllMocks();
});

describe("Wind reactor parity", () => {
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
