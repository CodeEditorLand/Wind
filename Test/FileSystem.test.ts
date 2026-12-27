/**
 * # Wind/Test/FileSystem.test.ts: file-system provider surface gate.
 *
 * @module Test/FileSystem
 *
 * ## Contract
 *
 * - `MountainCommands maps every file operation to a generated Channel value`:
 *   COPY/DELETE/EXISTS/MKDIR/MOVE/READ/READDIR/RENAME/STAT/UNWATCH/WATCH/WRITE
 *   equal the matching `Channel.File*` entries, and `RMDIR` aliases `DELETE` =
 *   `Channel.FileDelete`.
 * - `readFile forwards file:read with one path param and decodes a string`:
 *   `MountainIPCInvoke` gets `{ method: Channel.FileRead, params: "/a/b.txt" }`
 *   and the result decodes to the UTF-8 bytes.
 * - `writeFile forwards file:write with path and a byte buffer`: params are
 *   `["/a/b.txt", { buffer: [104, 105] }]`.
 * - `writeFile honours create/overwrite before writing`: `create: false` on a
 *   missing target rejects with `FileNotFoundError` (`EntryNotFound
 *   (FileSystemError)`) and sends no `file:write`; `overwrite: false` on an
 *   existing target rejects with `FileExistsError` (`EntryExists
 *   (FileSystemError)`) and sends no `file:write`. The allowed pairs
 *   (`create: false` existing, `overwrite: false` missing) still write, and
 *   omitted or all-true options write without a `file:exists` probe.
 * - `writeBinary honours create/overwrite over file:writeBinary`: the same
 *   `FileNotFoundError`/`FileExistsError` preflight applies before
 *   `file:writeBinary`, and default options write without a probe.
 * - `a file:exists probe failure is surfaced as UnknownFileSystemError`:
 *   the write is not attempted and the error is not folded into "missing".
 * - `exists, rename and watch forward file:exists/file:rename/file:watch`:
 *   `exists` returns the boolean result, `rename` sends both paths, and
 *   `watch` registers with `{ excludes: [], recursive: true }` while
 *   `dispose()` sends `file:unwatch` with the returned handle.
 * - `watch records handle metadata in the watch registry and dispose removes
 *   it`: once `file:watch` resolves, `LookupWatchHandle(handle)` returns the
 *   registration with the watched root URI, `recursive` and `excludes`;
 *   `dispose()` forgets it. A watch disposed before its handle resolves
 *   records no metadata and still sends `file:unwatch` for the late token.
 * - `stat and readdir map Mountain shapes to VS Code shapes`: `is_file` ->
 *   `FileType.File`, `is_directory` -> `FileType.Directory`, `size`/`created`/
 *   `modified` -> `size`/`ctime`/`mtime`; directory entries become
 *   `[name, FileType]` tuples.
 * - `delete and rmdir both send file:delete`: `RMDIR` aliases `DELETE`.
 * - `provider errors map to VS Code name tokens`: a "not found" rejection
 *   becomes a `FileNotFoundError` whose `name` is
 *   `EntryNotFound (FileSystemError)`; subclass names follow the
 *   `<token> (FileSystemError)` contract and the `is*Error` guards agree.
 * - `MUST` fail on any violation; no silent skip.
 *
 * ## Limits
 *
 * - Mocks `@tauri-apps/api/core` `invoke`; no real Mountain process is
 *   exercised. Watch event delivery (`sky://vfs/fileChange`) is not covered
 *   here; only the `file:watch`/`file:unwatch` request pairs are. The
 *   create/overwrite checks are a non-atomic exists-then-write preflight:
 *   Mountain's `file:write`/`file:writeBinary` write in place, so there is no
 *   atomic temp-file-and-rename write option.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	FileExistsError,
	FileNotFoundError,
	FileSystemProviderError,
	isFileExistsError,
	isFileNotFoundError,
	isFileSystemProviderError,
	isUnknownFileSystemError,
	PermissionError,
	toFileSystemProviderError,
	UnknownFileSystemError,
} from "../Source/FileSystem/Error/FileSystemProviderError.js";

import FileSystemProvider from "../Source/FileSystem/Implementation/FileSystemProviderImplementation.js";

import MountainCommands from "../Source/FileSystem/Implementation/MountainCommands.js";

import {
	LookupWatchHandle,
	ResetWatchRegistry,
} from "../Source/FileSystem/Implementation/WatchRegistry.js";

import FileType from "../Source/FileSystem/Type/FileType.js";

import { FileSystemErrorCode } from "../Source/FileSystem/Type/FileSystemType.js";

import Channel from "../Source/IPC/Channel.js";

const Invoke = vi.fn(
	async (
		Command: string,

		Args?: Record<string, unknown>,
	): Promise<unknown> => {
		if (Command !== "MountainIPCInvoke") return undefined;

		const Method = String(Args?.["method"] ?? "");

		if (Method === "file:read") return "hello";

		if (Method === "file:exists") return true;

		if (Method === "file:watch") return "7";

		if (Method === "file:stat") {
			return {
				created: 10,

				is_directory: false,

				is_file: true,

				modified: 20,

				size: 5,
			};
		}

		if (Method === "file:readdir") {
			return [
				{ is_file: true, name: "a.txt" },

				{ is_directory: true, name: "dir" },
			];
		}

		return undefined;
	},
);

vi.mock("@tauri-apps/api/core", () => ({
	invoke: (Command: string, Args?: Record<string, unknown>) =>
		Invoke(Command, Args),
}));

beforeEach(() => {
	Invoke.mockClear();

	ResetWatchRegistry();
});

describe("Wind file system provider", () => {
	it("MountainCommands maps every file operation to a generated Channel value", () => {
		expect(MountainCommands.COPY).toBe(Channel.FileCopy);

		expect(MountainCommands.DELETE).toBe(Channel.FileDelete);

		expect(MountainCommands.EXISTS).toBe(Channel.FileExists);

		expect(MountainCommands.MKDIR).toBe(Channel.FileMkdir);

		expect(MountainCommands.MOVE).toBe(Channel.FileMove);

		expect(MountainCommands.READ).toBe(Channel.FileRead);

		expect(MountainCommands.READDIR).toBe(Channel.FileReaddir);

		expect(MountainCommands.RENAME).toBe(Channel.FileRename);

		expect(MountainCommands.STAT).toBe(Channel.FileStat);

		expect(MountainCommands.UNWATCH).toBe(Channel.FileUnwatch);

		expect(MountainCommands.WATCH).toBe(Channel.FileWatch);

		expect(MountainCommands.WRITE).toBe(Channel.FileWrite);

		expect(MountainCommands.RMDIR).toBe(MountainCommands.DELETE);

		expect(MountainCommands.RMDIR).toBe(Channel.FileDelete);
	});

	it("readFile forwards file:read with one path param and decodes a string", async () => {
		expect(
			Array.from(await FileSystemProvider.readFile("file:///a/b.txt")),
		).toEqual(Array.from(new TextEncoder().encode("hello")));

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileRead,

			params: "/a/b.txt",
		});
	});

	it("writeFile forwards file:write with path and a byte buffer", async () => {
		await FileSystemProvider.writeFile(
			"file:///a/b.txt",

			new TextEncoder().encode("hi"),
		);

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWrite,

			params: ["/a/b.txt", { buffer: [104, 105] }],
		});
	});

	it("writeFile honours create/overwrite before writing", async () => {
		const Content = new TextEncoder().encode("hi");

		// `create: false` on a missing target refuses with FileNotFound.
		Invoke.mockImplementationOnce(async () => false);

		const Missing = await FileSystemProvider.writeFile(
			"file:///missing.txt",

			Content,

			{ create: false, overwrite: true },
		).catch((Error: unknown) => Error);

		expect(Missing).toBeInstanceOf(FileNotFoundError);

		expect(isFileNotFoundError(Missing)).toBe(true);

		expect((Missing as FileSystemProviderError).name).toBe(
			"EntryNotFound (FileSystemError)",
		);

		expect((Missing as FileSystemProviderError).code).toBe(
			FileSystemErrorCode.FileNotFound,
		);

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileExists,

			params: "/missing.txt",
		});

		expect(Invoke).not.toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWrite,

			params: expect.anything(),
		});

		// `overwrite: false` on an existing target refuses with FileExists.
		Invoke.mockClear();

		Invoke.mockImplementationOnce(async () => true);

		const Existing = await FileSystemProvider.writeFile(
			"file:///a/b.txt",

			Content,

			{ create: true, overwrite: false },
		).catch((Error: unknown) => Error);

		expect(Existing).toBeInstanceOf(FileExistsError);

		expect(isFileExistsError(Existing)).toBe(true);

		expect((Existing as FileSystemProviderError).name).toBe(
			"EntryExists (FileSystemError)",
		);

		expect((Existing as FileSystemProviderError).code).toBe(
			FileSystemErrorCode.FileExists,
		);

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileExists,

			params: "/a/b.txt",
		});

		expect(Invoke).not.toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWrite,

			params: expect.anything(),
		});
	});

	it("writeFile allows the matching create/overwrite cases and skips the probe by default", async () => {
		const Content = new TextEncoder().encode("hi");

		// `create: false` on an existing target writes.
		Invoke.mockImplementationOnce(async () => true);

		await FileSystemProvider.writeFile("file:///a/b.txt", Content, {
			create: false,
			overwrite: true,
		});

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWrite,

			params: ["/a/b.txt", { buffer: [104, 105] }],
		});

		// `overwrite: false` on a missing target writes.
		Invoke.mockClear();

		Invoke.mockImplementationOnce(async () => false);

		await FileSystemProvider.writeFile("file:///new.txt", Content, {
			create: true,
			overwrite: false,
		});

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWrite,

			params: ["/new.txt", { buffer: [104, 105] }],
		});

		// Omitted options (and all-true options) send no `file:exists` probe.
		Invoke.mockClear();

		await FileSystemProvider.writeFile("file:///a/b.txt", Content);

		await FileSystemProvider.writeFile("file:///a/b.txt", Content, {
			create: true,
			overwrite: true,
		});

		expect(Invoke).toHaveBeenCalledTimes(2);

		expect(
			Invoke.mock.calls.map(([, Args]: any[]) => Args?.["method"]),
		).toEqual([Channel.FileWrite, Channel.FileWrite]);
	});

	it("writeBinary honours create/overwrite over file:writeBinary", async () => {
		const Content = Uint8Array.from([1, 2]);

		// Default options write without a probe.
		await FileSystemProvider.writeBinary("file:///a/b.bin", Content);

		expect(Invoke).toHaveBeenCalledTimes(1);

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWriteBinary,

			params: ["/a/b.bin", { buffer: [1, 2] }],
		});

		// `create: false` on a missing target refuses with FileNotFound.
		Invoke.mockClear();

		Invoke.mockImplementationOnce(async () => false);

		const Missing = await FileSystemProvider.writeBinary(
			"file:///missing.bin",

			Content,

			{ create: false, overwrite: true },
		).catch((Error: unknown) => Error);

		expect(Missing).toBeInstanceOf(FileNotFoundError);

		expect(Invoke).not.toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWriteBinary,

			params: expect.anything(),
		});

		// `overwrite: false` on an existing target refuses with FileExists.
		Invoke.mockClear();

		Invoke.mockImplementationOnce(async () => true);

		const Existing = await FileSystemProvider.writeBinary(
			"file:///a/b.bin",

			Content,

			{ create: true, overwrite: false },
		).catch((Error: unknown) => Error);

		expect(Existing).toBeInstanceOf(FileExistsError);

		expect(Invoke).not.toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWriteBinary,

			params: expect.anything(),
		});

		// `overwrite: false` on a missing target writes.
		Invoke.mockClear();

		Invoke.mockImplementationOnce(async () => false);

		await FileSystemProvider.writeBinary("file:///new.bin", Content, {
			create: true,
			overwrite: false,
		});

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWriteBinary,

			params: ["/new.bin", { buffer: [1, 2] }],
		});
	});

	it("a file:exists probe failure is surfaced as UnknownFileSystemError", async () => {
		Invoke.mockImplementationOnce(async () =>
			Promise.reject(
				new globalThis.Error(
					"file:exists I/O error for /a: permission denied",
				),
			),
		);

		const Failure = await FileSystemProvider.writeFile(
			"file:///a/b.txt",

			new TextEncoder().encode("hi"),

			{ create: false, overwrite: true },
		).catch((Error: unknown) => Error);

		expect(Failure).toBeInstanceOf(UnknownFileSystemError);

		expect(isUnknownFileSystemError(Failure)).toBe(true);

		expect((Failure as FileSystemProviderError).name).toBe(
			"Unknown (FileSystemError)",
		);

		expect(Invoke).not.toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileWrite,

			params: expect.anything(),
		});
	});

	it("exists, rename and watch forward file:exists/file:rename/file:watch", async () => {
		expect(await FileSystemProvider.exists("file:///a/b.txt")).toBe(true);

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileExists,

			params: "/a/b.txt",
		});

		await FileSystemProvider.rename("file:///a", "file:///b");

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileRename,

			params: ["/a", "/b"],
		});

		const Watcher = FileSystemProvider.watch("file:///a");

		await vi.waitFor(() =>
			expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
				method: Channel.FileWatch,

				params: ["/a", { excludes: [], recursive: true }],
			}),
		);

		Watcher.dispose();

		await vi.waitFor(() =>
			expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
				method: Channel.FileUnwatch,

				params: "7",
			}),
		);
	});

	it("watch forwards excludes/recursive and a rejected WATCH stays disposable", async () => {
		Invoke.mockImplementationOnce(async () =>
			Promise.reject(new Error("watch unavailable")),
		);

		const Watcher = FileSystemProvider.watch("file:///a", {
			excludes: ["**/node_modules/**"],

			recursive: false,
		});

		await vi.waitFor(() =>
			expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
				method: Channel.FileWatch,

				params: [
					"/a",

					{
						excludes: ["**/node_modules/**"],

						recursive: false,
					},
				],
			}),
		);

		expect(() => Watcher.dispose()).not.toThrow();

		await Promise.resolve();

		expect(Invoke).not.toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileUnwatch,

			params: expect.anything(),
		});
	});

	it("watch records handle metadata in the watch registry and dispose removes it", async () => {
		const Watcher = FileSystemProvider.watch("file:///a/b", {
			excludes: ["**/node_modules/**"],

			recursive: false,
		});

		await vi.waitFor(() => expect(LookupWatchHandle("7")).toBeDefined());

		const Registration = LookupWatchHandle("7");

		expect(Registration?.root.scheme).toBe("file");

		expect(Registration?.root.path).toBe("/a/b");

		expect(Registration?.recursive).toBe(false);

		expect(Registration?.excludes).toEqual(["**/node_modules/**"]);

		Watcher.dispose();

		expect(LookupWatchHandle("7")).toBeUndefined();

		await vi.waitFor(() =>
			expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
				method: Channel.FileUnwatch,

				params: "7",
			}),
		);
	});

	it("watch disposed before its handle resolves records no metadata and still unwatches", async () => {
		let ResolveWatch: ((Handle: string) => void) | undefined;

		Invoke.mockImplementationOnce(
			() =>
				new Promise<string>((Resolve) => {
					ResolveWatch = Resolve;
				}),
		);

		const Watcher = FileSystemProvider.watch("file:///a/b");

		expect(ResolveWatch).toBeDefined();

		Watcher.dispose();

		ResolveWatch!("9");

		await vi.waitFor(() =>
			expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
				method: Channel.FileUnwatch,

				params: "9",
			}),
		);

		expect(LookupWatchHandle("9")).toBeUndefined();
	});

	it("stat and readdir map Mountain shapes to VS Code shapes", async () => {
		const Stat = await FileSystemProvider.stat("file:///a/b.txt");

		expect(Stat.type).toBe(FileType.File);

		expect(Stat.size).toBe(5);

		expect(Stat.ctime).toBe(10);

		expect(Stat.mtime).toBe(20);

		expect(await FileSystemProvider.readdir("file:///a")).toEqual([
			["a.txt", FileType.File],

			["dir", FileType.Directory],
		]);
	});

	it("delete and rmdir both send file:delete", async () => {
		await FileSystemProvider.delete("file:///a/b.txt");

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileDelete,

			params: "/a/b.txt",
		});

		Invoke.mockClear();

		await FileSystemProvider.rmdir("file:///a");

		expect(Invoke).toHaveBeenCalledWith("MountainIPCInvoke", {
			method: Channel.FileDelete,

			params: "/a",
		});
	});

	it("provider errors map to VS Code name tokens", async () => {
		Invoke.mockRejectedValueOnce(new globalThis.Error("file not found"));

		const Failure = await FileSystemProvider.readFile(
			"file:///missing",
		).catch((Error: unknown) => Error);

		expect(Failure).toBeInstanceOf(FileSystemProviderError);

		expect(isFileSystemProviderError(Failure)).toBe(true);

		expect((Failure as FileSystemProviderError).name).toBe(
			"EntryNotFound (FileSystemError)",
		);

		expect((Failure as FileSystemProviderError)._tag).toBe(
			"FileNotFoundError",
		);

		expect(new FileNotFoundError("/x").name).toBe(
			"EntryNotFound (FileSystemError)",
		);

		expect(new FileExistsError("/x").name).toBe(
			"EntryExists (FileSystemError)",
		);

		expect(new PermissionError("/x").name).toBe(
			"NoPermissions (FileSystemError)",
		);

		expect(new UnknownFileSystemError("x").name).toBe(
			"Unknown (FileSystemError)",
		);

		expect(isFileNotFoundError(new FileNotFoundError("/x"))).toBe(true);

		expect(isFileNotFoundError(new globalThis.Error("x"))).toBe(false);

		const Existing = new FileNotFoundError("/x");

		expect(toFileSystemProviderError(Existing, "ctx")).toBe(Existing);

		expect(
			toFileSystemProviderError(
				new globalThis.Error("no such file"),

				"readFile",

				"/x",
			),
		).toBeInstanceOf(FileNotFoundError);
	});
});
