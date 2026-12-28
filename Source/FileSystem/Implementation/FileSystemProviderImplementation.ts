/**
 * # Wind/Source/FileSystem/Implementation/FileSystemProviderImplementation.ts: Tauri-IPC implementation of the FileSystemProvider service.
 *
 * @module FileSystem/Implementation/FileSystemProviderImplementation
 *
 * @see {@link FileSystem/Interface/FileSystemProviderService} Service interface
 * @category Implementation
 *
 * ## Contract
 *
 * - Default export `FileSystemProvider` is built by `buildFileSystemService()`: URI-string methods parse via `URI.parse`, call `MountainFileSystemProvider`, and rethrow failures through `toFileSystemProviderError`.
 * - Every Mountain call goes through `TauriInvoke("MountainIPCInvoke", { method, params })`; `params` is the single argument when one is passed, otherwise the argument array.
 * - `writeFile` sends the bytes as `{ buffer: number[] }` so binary content survives; `writeBinary` sends `{ buffer: number[] }` over `file:writeBinary` and `readBinary` decodes `file:readBinary`'s `{ buffer: <base64> }` envelope. Both honour VS Code's `IFileWriteOptions`: `create: false` refuses a missing target with `FileNotFoundError`, `overwrite: false` refuses an existing target with `FileExistsError`, and the `file:exists` preflight runs only when one of those flags is false, so omitted (or all-true) options keep the default create-and-overwrite write with no extra IPC. `mkdir` defaults `recursive` to `true`; `exists` sends `file:exists` and returns `result === true`; `rename` sends `file:rename` with source and destination paths; `renameFileAtomic` sends `file:renameFileAtomic` with `{ overwrite }` (default `true`); `realpath` sends `file:realpath` and revives the returned URI components; `watch` registers via `WATCH` with `{ excludes: options?.excludes ?? [], recursive: options?.recursive ?? true }` (so VS Code's required `excludes` and `recursive` watch options reach Mountain), records `handle -> { root: uri, recursive, excludes }` in `Implementation/WatchRegistry.ts` once the handle resolves so `sky://vfs/fileChange` events can be correlated to their watch root, and `dispose()` forgets that registration and sends `UNWATCH` once with the returned token.
 * - `MountainCommands` lives in `Implementation/MountainCommands.ts`.
 *
 * ## Limits
 *
 * - Mountain's `file:write`/`file:writeBinary` always create parents and overwrite, and write in place. `writeFile`/`writeBinary` therefore have no atomic temp-file-and-rename semantics (`renameFileAtomic` is the only atomic rename path), and `IFileWriteOptions.unlock` is not modelled by Wind's options type. The `create`/`overwrite` checks are a non-atomic exists-then-write preflight: a concurrent creator/remover between the probe and the write can still win the race.
 * - `readFile` and `readBinary` accept a base64 `{ buffer }` envelope (legacy string, `Uint8Array` or number array also accepted) and throw `UnknownFileSystemError` for other shapes; `readdir` and `stat` validate only the top-level result shape.
 * - `watch` lets synchronous URI/path validation errors propagate so the service maps them to a `FileSystemProviderError`; a rejected `WATCH` promise is swallowed (no unhandled rejection) and the returned disposable becomes a no-op because there is no handle to unwatch. Disposing before the handle resolves still sends `UNWATCH` when the token arrives but records no registry metadata, and disposing twice is idempotent.
 */

import DecodeBase64 from "@codeeditorland/common/Target/Function/DecodeBase64.js";

import { SystemClock } from "@codeeditorland/common/Target/Function/Clock.js";

import { invoke as TauriInvoke } from "@tauri-apps/api/core";

import FileExistsError from "../Error/FileSystemProviderError/Class/FileExistsError.js";

import FileNotFoundError from "../Error/FileSystemProviderError/Class/FileNotFoundError.js";

import InvalidPathError from "../Error/FileSystemProviderError/Class/InvalidPathError.js";

import toFileSystemProviderError from "../Error/FileSystemProviderError/Conversion/toFileSystemProviderError.js";

import UnknownFileSystemError from "../Error/FileSystemProviderError/Class/UnknownFileSystemError.js";

import type FileSystemProviderService from "../Interface/FileSystemProvider.js";

import type {
	IDisposable,
	IFileSystemProvider,
	IFileWriteOptions,
	IWatchOptions,
} from "../Type/FileSystemType";

import FileType from "../Type/FileType.js";

import URI from "../Type/URI.js";

import MountainCommands from "./MountainCommands.js";

import {
	ForgetWatchHandle,
	RecordWatchHandle,
	type WatchRegistration,
} from "./WatchRegistry.js";

// ============================================================================
// Mountain IPC Commands

/**
 * `URI.parse` returns the base `URI` type of the derived declaration
 * (`Source/Types/Rest/Generated/base/common/uri.d.ts`, emitted from the
 * pinned VS Code `uri.ts`).
 */
const ParseURI = (Value: string): URI => URI.parse(Value);

// ============================================================================

// Mountain IPC command names for file system operations come from
// `MountainCommands.ts`, which reads the generated `IPC/Channel.ts` mirror.

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert URI to file system path
 * @param uri - URI to convert
 * @returns File system path string
 */
function uriToPath(uri: URI): string {

	// fsPath is a getter on the real VS Code URI, not a method call.
	const path = uri.fsPath;

	if (!path) {
		throw new InvalidPathError(uri.toString());
	}

	return path;
}

/**
 * Convert Mountain stats to IStat format
 * @param stats - Mountain stats object
 * @returns Formatted IStats
 */
function toIStat(stats: {
	type?: number;

	is_file?: boolean;

	is_directory?: boolean;

	size?: number;

	ctime?: number;

	mtime?: number;

	created?: number;

	modified?: number;

	accessed?: number;
}): {

	type: number;

	size: number;

	ctime: number;

	mtime: number;

	permissions?: number;
} {

	// Mountain's `file:stat` answers VS Code's `IStat` shape
	// (`{type, size, ctime, mtime}`); legacy providers answered
	// `{is_file, is_directory, ...}`. Accept both so a directory never
	// collapses to `FileType.Unknown` ("already exists but is not a
	// directory").
	let type: FileType;

	if (typeof stats.type === "number") {
		type = stats.type as FileType;
	} else if (stats.is_directory) {
		type = FileType.Directory;
	} else if (stats.is_file) {
		type = FileType.File;
	} else {
		type = FileType.Unknown;
	}

	return {
		ctime:
			stats.ctime ??
			stats.created ??
			stats.mtime ??
			stats.modified ??
			SystemClock.WallMillis(),

		mtime: stats.mtime ?? stats.modified ?? SystemClock.WallMillis(),

		size: stats.size ?? 0,

		type,
	};
}

/**
 * Convert Mountain directory entries to VSCode format
 * @param entries - Mountain directory entries
 * @returns Array of [name, FileType] tuples
 */
function toDirectoryEntries(entries: unknown[]): [string, FileType][] {

	return entries.map((raw) => {
		const entry = raw as
			| [string, number]
			| { name: string; is_file?: boolean; is_directory?: boolean };

		// Mountain's `file:readdir` answers VS Code's `[name, FileType]`
		// tuples; legacy providers answered `{name, is_file, is_directory}`.
		if (Array.isArray(entry)) {
			return [entry[0], entry[1] as FileType];
		}

		let type: FileType;

		if (entry.is_directory) {
			type = FileType.Directory;
		} else if (entry.is_file) {
			type = FileType.File;
		} else {
			type = FileType.Unknown;
		}

		return [entry.name, type];
	});
}

/**
 * Decode a Mountain read result (`{ buffer: <base64 | number[]> }`, a bare
 * `Uint8Array`/number array, or a legacy string) into raw bytes.
 */
function decodeReadResult(result: unknown, source: string): Uint8Array {

	if (typeof result === "string") {
		// Convert string to Uint8Array
		return new TextEncoder().encode(result);
	}

	if (result instanceof Uint8Array) {
		return result;
	}

	if (Array.isArray(result)) {
		return new Uint8Array(result as number[]);
	}

	if (result !== null && typeof result === "object") {
		const Raw = (result as { buffer?: unknown }).buffer;

		if (typeof Raw === "string") {
			const Decoded = DecodeBase64(Raw);

			if (Decoded) return Decoded;
		}

		if (Raw instanceof Uint8Array) {
			return Raw;
		}

		if (Array.isArray(Raw)) {
			return new Uint8Array(Raw as number[]);
		}
	}

	throw new UnknownFileSystemError(`Unexpected result format from ${source}`);
}

/**
 * Enforce VS Code's `IFileWriteOptions` contract before a write:
 * - `create: false` refuses a target that does not exist (`FileNotFoundError`);
 * - `overwrite: false` refuses a target that already exists (`FileExistsError`).
 *
 * The `file:exists` probe is skipped when both flags are effectively `true`
 * (the default), so an ordinary write sends no extra IPC. A probe rejection is
 * surfaced as `UnknownFileSystemError` instead of being folded into "missing"
 * (Mountain propagates I/O errors from `file:exists` for the same reason).
 */
async function assertWriteAllowed(
	invoke: (command: string, ...args: unknown[]) => Promise<unknown>,

	path: string,

	options?: Partial<IFileWriteOptions>,
): Promise<void> {

	const Create = options?.create !== false;

	const Overwrite = options?.overwrite !== false;

	if (Create && Overwrite) return;

	let Exists: boolean;

	try {
		Exists = (await invoke(MountainCommands.EXISTS, path)) === true;
	} catch (ProbeError) {
		throw new UnknownFileSystemError(
			`Unable to check whether ${path} exists before writing: ${
				ProbeError instanceof Error
					? ProbeError.message
					: String(ProbeError)
			}`,

			ProbeError,
		);
	}

	if (!Exists && !Create) {
		throw new FileNotFoundError(path);
	}

	if (Exists && !Overwrite) {
		throw new FileExistsError(path);
	}
}

// ============================================================================
// Helper: Create provider with IPC access
// ============================================================================

/** Builds a `MountainFileSystemProvider` bound to the supplied invoke function. */
const createProvider = (
	invoke: (command: string, ...args: unknown[]) => Promise<unknown>,
) => {

	/** URI-object file-system provider that maps operations onto Mountain IPC commands. */
	class MountainFileSystemProvider implements IFileSystemProvider {
		async readFile(uri: URI): Promise<Uint8Array> {
			const path = uriToPath(uri);

			try {
				return decodeReadResult(
					await invoke(MountainCommands.READ, path),

					"file:read",
				);
			} catch (error) {
				throw toFileSystemProviderError(error, "readFile", path);
			}
		}

		async readBinary(uri: URI): Promise<Uint8Array> {
			const path = uriToPath(uri);

			try {
				return decodeReadResult(
					await invoke(MountainCommands.READBINARY, path),

					"file:readBinary",
				);
			} catch (error) {
				throw toFileSystemProviderError(error, "readBinary", path);
			}
		}

		async writeFile(
			uri: URI,

			content: Uint8Array,

			options?: IFileWriteOptions,
		): Promise<void> {
			const path = uriToPath(uri);

			try {
				await assertWriteAllowed(invoke, path, options);

				// Mountain's `file:write` accepts a `{ buffer: number[] }`
				// envelope; sending bytes keeps binary content intact instead
				// of round-tripping through UTF-8 text.
				await invoke(MountainCommands.WRITE, path, {
					buffer: Array.from(content),
				});
			} catch (error) {
				throw toFileSystemProviderError(error, "writeFile", path);
			}
		}

		async writeBinary(
			uri: URI,

			content: Uint8Array,

			options?: IFileWriteOptions,
		): Promise<void> {
			const path = uriToPath(uri);

			try {
				await assertWriteAllowed(invoke, path, options);

				// Mountain's `file:writeBinary` accepts either a UTF-8 string
				// or a `{ buffer: number[] }` envelope; the envelope keeps
				// arbitrary bytes intact.
				await invoke(MountainCommands.WRITEBINARY, path, {
					buffer: Array.from(content),
				});
			} catch (error) {
				throw toFileSystemProviderError(error, "writeBinary", path);
			}
		}

		async delete(uri: URI): Promise<void> {
			const path = uriToPath(uri);

			try {
				await invoke(MountainCommands.DELETE, path);
			} catch (error) {
				throw toFileSystemProviderError(error, "delete", path);
			}
		}

		async exists(uri: URI): Promise<boolean> {
			const path = uriToPath(uri);

			try {
				return (await invoke(MountainCommands.EXISTS, path)) === true;
			} catch (error) {
				throw toFileSystemProviderError(error, "exists", path);
			}
		}

		async rename(source: URI, destination: URI): Promise<void> {
			const sourcePath = uriToPath(source);

			const destPath = uriToPath(destination);

			try {
				await invoke(MountainCommands.RENAME, sourcePath, destPath);
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"rename",

					`${sourcePath} -> ${destPath}`,
				);
			}
		}

		async renameFileAtomic(
			source: URI,

			destination: URI,

			options: { overwrite?: boolean } = {},
		): Promise<void> {
			const sourcePath = uriToPath(source);

			const destPath = uriToPath(destination);

			try {
				await invoke(
					MountainCommands.RENAMEFILEATOMIC,

					sourcePath,

					destPath,

					{ overwrite: options.overwrite ?? true },
				);
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"renameFileAtomic",

					`${sourcePath} -> ${destPath}`,
				);
			}
		}

		async realpath(uri: URI): Promise<URI> {
			const path = uriToPath(uri);

			try {
				const result = await invoke(MountainCommands.REALPATH, path);

				if (typeof result === "string") {
					return URI.parse(result);
				}

				if (result !== null && typeof result === "object") {
					const Revived = URI.revive(
						result as Parameters<typeof URI.revive>[0],
					);

					if (Revived) return Revived;
				}

				throw new UnknownFileSystemError(
					"Unexpected result format from file:realpath",
				);
			} catch (error) {
				throw toFileSystemProviderError(error, "realpath", path);
			}
		}

		async copy(source: URI, destination: URI): Promise<void> {
			const sourcePath = uriToPath(source);

			const destPath = uriToPath(destination);

			try {
				await invoke(MountainCommands.COPY, sourcePath, destPath);
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"copy",

					`${sourcePath} -> ${destPath}`,
				);
			}
		}

		async move(source: URI, destination: URI): Promise<void> {
			const sourcePath = uriToPath(source);

			const destPath = uriToPath(destination);

			try {
				await invoke(MountainCommands.MOVE, sourcePath, destPath);
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"move",

					`${sourcePath} -> ${destPath}`,
				);
			}
		}

		async readdir(uri: URI): Promise<[string, FileType][]> {
			const path = uriToPath(uri);

			try {
				const result = await invoke(MountainCommands.READDIR, path);

				if (!Array.isArray(result)) {
					throw new UnknownFileSystemError(
						"Unexpected result format from file:readdir",
					);
				}

				return toDirectoryEntries(result as unknown[]);
			} catch (error) {
				throw toFileSystemProviderError(error, "readdir", path);
			}
		}

		async mkdir(
			uri: URI,

			options: { recursive?: boolean } = {},
		): Promise<void> {
			const path = uriToPath(uri);

			try {
				await invoke(
					MountainCommands.MKDIR,

					path,

					options.recursive ?? true,
				);
			} catch (error) {
				throw toFileSystemProviderError(error, "mkdir", path);
			}
		}

		async rmdir(uri: URI): Promise<void> {
			const path = uriToPath(uri);

			try {
				// Mountain doesn't have a separate rmdir, use delete
				await invoke(MountainCommands.RMDIR, path);
			} catch (error) {
				throw toFileSystemProviderError(error, "rmdir", path);
			}
		}

		async stat(uri: URI): Promise<{
			type: number;

			size: number;

			ctime: number;

			mtime: number;

			permissions?: number;
		}> {
			const path = uriToPath(uri);

			try {
				const result = await invoke(MountainCommands.STAT, path);

				if (!result || typeof result !== "object") {
					throw new UnknownFileSystemError(
						"Unexpected result format from file:stat",
					);
				}

				return toIStat(
					result as {
						is_file?: boolean;

						is_directory?: boolean;

						size?: number;

						created?: number;

						modified?: number;

						accessed?: number;
					},
				);
			} catch (error) {
				throw toFileSystemProviderError(error, "stat", path);
			}
		}

		watch(uri: URI, options: IWatchOptions): IDisposable {
			// Register the watcher with Mountain (`file:watch` returns the
			// handle; `file:unwatch` cancels it). Mountain emits changes as
			// `sky://vfs/fileChange` carrying that handle. Once the handle
			// resolves, record `handle -> { root, recursive, excludes }` in
			// the watch registry so the workbench adapter can correlate
			// incoming events with this watch root and drop unrelated ones.
			let Disposed = false;

			// Validate the path before creating anything: an invalid URI is a
			// caller error the service wrapper maps to a provider error.
			const Path = uriToPath(uri);

			const WatchOptions = {
				excludes: [...(options?.excludes ?? [])],

				recursive: options?.recursive ?? true,
			};

			let Registration: WatchRegistration | undefined;

			const Handle: Promise<string | undefined> = (
				invoke(
					MountainCommands.WATCH,

					Path,

					WatchOptions,
				) as Promise<string>
			)
				.then((Token) => {
					if (
						!Disposed &&
						typeof Token === "string" &&
						Token.length > 0
					) {
						Registration = RecordWatchHandle(
							Token,

							uri,

							WatchOptions,
						);
					}

					return Token;
				})
				.catch(() => undefined);

			return {
				dispose: () => {
					if (Disposed) return;

					Disposed = true;

					const Registered = Registration;

					Registration = undefined;

					if (Registered !== undefined) {
						ForgetWatchHandle(Registered);
					}

					Handle.then((Token) => {
						if (typeof Token !== "string" || Token.length === 0)

							return;

						return invoke(MountainCommands.UNWATCH, Token);
					}).catch(() => {});
				},
			};
		}
	}

	return new MountainFileSystemProvider();
};

// ============================================================================
// Service (plain async)
// ============================================================================

/**
 * Build the FileSystemProvider service. Every method is plain async;
 * failures throw `FileSystemProviderError` subclasses (VS Code name
 * contract preserved by the error classes themselves).
 */
function buildFileSystemService(): FileSystemProviderService {

	// Create the provider with IPC access
	const provider = createProvider((command, ...args) =>
		TauriInvoke("MountainIPCInvoke", {
			method: command,
			params: args.length === 1 ? args[0] : args,
		}),
	);

	return {
		copy: async (source: string, destination: string) => {
			try {
				await provider.copy(ParseURI(source), ParseURI(destination));
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"copy",

					`${source} -> ${destination}`,
				);
			}
		},

		delete: async (uri: string) => {
			try {
				await provider.delete(ParseURI(uri));
			} catch (error) {
				throw toFileSystemProviderError(error, "delete", uri);
			}
		},

		exists: async (uri: string) => {
			try {
				return await provider.exists(ParseURI(uri));
			} catch (error) {
				throw toFileSystemProviderError(error, "exists", uri);
			}
		},

		mkdir: async (uri: string, options = {}) => {
			try {
				await provider.mkdir(ParseURI(uri), options);
			} catch (error) {
				throw toFileSystemProviderError(error, "mkdir", uri);
			}
		},

		move: async (source: string, destination: string) => {
			try {
				await provider.move(ParseURI(source), ParseURI(destination));
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"move",

					`${source} -> ${destination}`,
				);
			}
		},

		provider: provider as unknown as IFileSystemProvider,

		readBinary: async (uri: string) => {
			try {
				return await provider.readBinary(ParseURI(uri));
			} catch (error) {
				throw toFileSystemProviderError(error, "readBinary", uri);
			}
		},

		readFile: async (uri: string) => {
			try {
				return await provider.readFile(ParseURI(uri));
			} catch (error) {
				throw toFileSystemProviderError(error, "readFile", uri);
			}
		},

		readdir: async (uri: string) => {
			try {
				return (await provider.readdir(ParseURI(uri))).map(
					([name, type]) =>
						[name, type as number] as [string, number],
				);
			} catch (error) {
				throw toFileSystemProviderError(error, "readdir", uri);
			}
		},

		realpath: async (uri: string) => {
			try {
				return (await provider.realpath(ParseURI(uri))).toString();
			} catch (error) {
				throw toFileSystemProviderError(error, "realpath", uri);
			}
		},

		rename: async (source: string, destination: string) => {
			try {
				await provider.rename(
					ParseURI(source),

					ParseURI(destination),
				);
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"rename",

					`${source} -> ${destination}`,
				);
			}
		},

		renameFileAtomic: async (
			source: string,

			destination: string,

			options,
		) => {
			try {
				await provider.renameFileAtomic(
					ParseURI(source),

					ParseURI(destination),

					options,
				);
			} catch (error) {
				throw toFileSystemProviderError(
					error,

					"renameFileAtomic",

					`${source} -> ${destination}`,
				);
			}
		},

		rmdir: async (uri: string) => {
			try {
				await provider.rmdir(ParseURI(uri));
			} catch (error) {
				throw toFileSystemProviderError(error, "rmdir", uri);
			}
		},

		stat: async (uri: string) => {
			try {
				return await provider.stat(ParseURI(uri));
			} catch (error) {
				throw toFileSystemProviderError(error, "stat", uri);
			}
		},

		watch: (uri: string, options = { recursive: true }) => {
			try {
				return provider.watch(ParseURI(uri), options);
			} catch (error) {
				throw toFileSystemProviderError(error, "watch", uri);
			}
		},

		writeBinary: async (
			uri: string,

			content: Uint8Array,

			options?: { create?: boolean; overwrite?: boolean },
		) => {
			try {
				await provider.writeBinary(ParseURI(uri), content, {
					create: options?.create ?? true,

					overwrite: options?.overwrite ?? true,
				});
			} catch (error) {
				throw toFileSystemProviderError(error, "writeBinary", uri);
			}
		},

		writeFile: async (uri: string, content: Uint8Array, options = {}) => {
			try {
				await provider.writeFile(ParseURI(uri), content, {
					create: options.create ?? true,
					overwrite: options.overwrite ?? true,
				} as IFileWriteOptions);
			} catch (error) {
				throw toFileSystemProviderError(error, "writeFile", uri);
			}
		},
	} satisfies FileSystemProviderService;
}

/** Singleton FileSystemProvider service wired to Tauri IPC. */
const FileSystemProvider = buildFileSystemService();

export default FileSystemProvider;
