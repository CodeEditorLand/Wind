/**
 * # Wind/Test/UpstreamReuse.test.ts: behavior checks for upstream VS Code helpers reused by Wind.
 *
 * @module Test/UpstreamReuse
 *
 * ## Contract
 *
 * - Wind filesystem errors are recognised by upstream `toFileSystemProviderErrorCode`.
 * - Wind's Mountain-error classifier emits the same upstream token names.
 * - Watch event paths are encoded by upstream `URI.file`, including `#` in a filename.
 */

import { beforeEach, describe, expect, it } from "vitest";

import {
	FileSystemProviderErrorCode,
	FileType as UpstreamFileType,
	toFileSystemProviderErrorCode,
} from "@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/platform/files/common/files.js";

import {
	FileExistsError,
	FileNotFoundError,
	PermissionError,
	UnknownFileSystemError,
} from "../Source/FileSystem/Error/FileSystemProviderError.js";

import {
	MapWatchFileChanges,
	RecordWatchHandle,
	ResetWatchRegistry,
} from "../Source/FileSystem/Implementation/WatchRegistry.js";

import FileType from "../Source/FileSystem/Type/FileType.js";

import URI from "../Source/FileSystem/Type/URI.js";

import {
	ClassifyFileSystemError,
	MarkFileSystemError,
} from "../Source/IPC/FileSystemError.js";

describe("Wind upstream helper reuse", () => {
	it("RecognizesWindFileSystemErrorsWithUpstreamCode", () => {
		const Missing = new FileNotFoundError("/missing");

		const Existing = new FileExistsError("/existing");

		const Denied = new PermissionError("/denied");

		const Unknown = new UnknownFileSystemError("unexpected");

		expect(toFileSystemProviderErrorCode(Missing)).toBe(
			FileSystemProviderErrorCode.FileNotFound,
		);

		expect(toFileSystemProviderErrorCode(Existing)).toBe(
			FileSystemProviderErrorCode.FileExists,
		);

		expect(toFileSystemProviderErrorCode(Denied)).toBe(
			FileSystemProviderErrorCode.NoPermissions,
		);

		expect(toFileSystemProviderErrorCode(Unknown)).toBe(
			FileSystemProviderErrorCode.Unknown,
		);
	});

	it("MapsMountainFileSystemErrorsToUpstreamTokens", () => {
		const Missing = ClassifyFileSystemError(
			"No such file or directory (os error 2)",
		);

		expect(Missing).toEqual({
			code: "FileNotFound",

			fileOperationResult: 1,

			name: `${FileSystemProviderErrorCode.FileNotFound} (FileSystemError)`,
		});

		const Wrapped = MarkFileSystemError(new Error("ENOENT"));

		expect(toFileSystemProviderErrorCode(Wrapped as Error)).toBe(
			FileSystemProviderErrorCode.FileNotFound,
		);

		expect(
			ClassifyFileSystemError("Permission denied (os error 13)")?.name,
		).toBe(
			`${FileSystemProviderErrorCode.NoPermissions} (FileSystemError)`,
		);

		expect(ClassifyFileSystemError("File exists (os error 17)")?.name).toBe(
			`${FileSystemProviderErrorCode.FileExists} (FileSystemError)`,
		);
	});

	it("ReexportsUpstreamFileTypeEnum", () => {
		expect(FileType).toBe(UpstreamFileType);

		expect(FileType.Unknown).toBe(0);

		expect(FileType.File).toBe(1);

		expect(FileType.Directory).toBe(2);

		expect(FileType.SymbolicLink).toBe(64);
	});

	it("EncodesWatcherPathsThroughUpstreamURI", () => {
		ResetWatchRegistry();

		RecordWatchHandle("watch-1", URI.file("C:\\work"), {
			excludes: [],

			recursive: true,
		});

		const Mapped = MapWatchFileChanges(
			{
				handle: "watch-1",

				kind: "change",

				path: "C:\\work\\#hash.txt",
			},

			"file",
		);

		expect(Mapped).toHaveLength(1);

		expect(Mapped[0]?.resource.toString()).toBe(
			URI.file("C:\\work\\#hash.txt").toString(),
		);

		expect(Mapped[0]?.resource.fragment).toBe("");

		expect(Mapped[0]?.resource.path.endsWith("/#hash.txt")).toBe(true);
	});

	it("MatchesWatchExcludesThroughUpstreamGlob", () => {
		ResetWatchRegistry();

		RecordWatchHandle("watch-glob", URI.file("C:\\work"), {
			excludes: [
				"**/node_modules/**",
				"**/*.{log,tmp}",
				"**/file[0-9].txt",
			],

			recursive: true,
		});

		const Mapped = MapWatchFileChanges(
			{
				changes: [
					{
						resource: "C:\\work\\node_modules\\pkg\\index.js",

						type: 0,
					},
					{
						resource: "C:\\work\\src\\node_modules\\pkg\\index.js",

						type: 0,
					},
					{ resource: "C:\\work\\src\\index.js", type: 0 },
					{ resource: "C:\\work\\debug.log", type: 0 },
					{ resource: "C:\\work\\cache.tmp", type: 0 },
					{ resource: "C:\\work\\file7.txt", type: 0 },
					{ resource: "C:\\work\\fileA.txt", type: 0 },
				],

				handle: "watch-glob",
			},

			"file",
		);

		expect(Mapped.map((Change) => Change.resource.path)).toEqual([
			URI.file("C:\\work\\src\\index.js").path,

			URI.file("C:\\work\\fileA.txt").path,
		]);
	});

	beforeEach(() => {
		ResetWatchRegistry();
	});
});
