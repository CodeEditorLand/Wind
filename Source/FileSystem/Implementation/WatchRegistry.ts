/**
 * # Wind/Source/FileSystem/Implementation/WatchRegistry.ts: handle -> watch root registry and file-change mapper for Mountain watchers.
 *
 * @module FileSystem/Implementation/WatchRegistry
 *
 * ## Contract
 *
 * - `RecordWatchHandle(handle, root, options)` stores one `WatchRegistration` keyed by the normalized handle (`string`, or finite `number` as string) with the watched root URI, its normalized URI path, and `recursive`/`excludes` options; re-recording a handle replaces its entry. `ForgetWatchHandle(registration)` removes only the exact registration it is given, `LookupWatchHandle(handle)` returns the current registration, `HasWatchMetadata()` reports whether any registration exists, and `ListWatchHandles()` returns the current registrations.
 * - `MapWatchFileChanges(payload, scheme)` maps one `sky://vfs/fileChange` payload to workbench `{ resource, type }` changes:
 *   - `{ handle, changes }` batches revive each `{ resource, type }` (URI string, URI components, or filesystem path string), keep only finite numeric types for `scheme`, and, when the handle has a registration, only resources inside that watch root (respecting `recursive`/`excludes`); a batch for an unknown handle is dropped while any registration exists.
 *   - `{ handle, kind, path }` events map `create`/`change`/`delete` to types 1/0/2 and build the resource relative to the registered watch root (root scheme/authority preserved, path replaced by the event path); paths outside the root, nested paths for a non-recursive watch, and excluded globs are dropped. A `rename`/`moved` event carrying an old path (`oldPath`/`from`/`fromPath`/`previousPath`/`oldUri`/`sourcePath`) emits delete (2) for the old path and create (1) for the new path, dropping whichever side is outside the root; a rename without an old path emits only create (1).
 *   - When the registry is empty (legacy hosts or registrations predating metadata), `{ handle, kind, path }` events fall back to the previous behavior: `file` scheme only, paths converted with `FileURIOfPath`; batch changes are filtered by `scheme` only.
 * - Containment is computed on normalized URI paths (`/` separators, trailing slash removed except filesystem roots) and is case-insensitive for Windows drive/UNC roots. Excludes are VS Code-style globs matched through upstream `vs/base/common/glob` `parse` against the path relative to the watch root.
 * - Watch handle metadata is extension-host session state stored in the shared `ExtensionHostSessions` scope (`Function/MessagePort/ExtensionHostSession.ts`), the same single generation fence as the port relay state: `AcquireExtensionHostPort` clears that scope on every new extension-host port, so watch registrations from a dead host cannot correlate or suppress the next session's file-change events. `ResetWatchRegistry()` clears only the current session's watch registrations and the pure bounded glob parse cache (used by tests and host teardown).
 *
 * ## Limits
 *
 * - Handle metadata is in-memory and per Wind module instance; it is not persisted or sent to Mountain. Events arriving before the asynchronous `file:watch` registration resolves see an empty registry and use the legacy fallback. A new extension-host port acquire resets the shared extension-host session (port relay state and watch registrations together), so callers re-record their handles when the host reattaches.
 * - Glob matching is upstream VS Code's `glob.parse`: it supports `**`, `*`, `?`, brace alternation and character classes. Exclude patterns are normalised to `/` separators and a leading `./` is stripped before parsing.
 * - Duplicate suppression across events is the subscriber's job (`Workbench/Implementation/WorkbenchIntegrationImplementation.ts` coalesces identical `resource`/`type` changes within 100 ms); this module only deduplicates identical entries inside one `{ changes }` batch or rename result.
 */

import { IsURISchemeSyntax } from "@codeeditorland/common/Generated/URISchemeRegistry/Constants.js";

import { CreateContainer } from "@codeeditorland/common/Target/Function/Container.js";

import type {
	Container,
	Kind,
	NoFacets,
} from "@codeeditorland/common/Target/Function/Container.js";

import { EnsureExtensionHostSession } from "../../Function/MessagePort/ExtensionHostSession.js";

import {
	parse as ParseGlob,
	type ParsedPattern,
} from "@codeeditorland/rest/Target/Microsoft/VSCode/out/vs/base/common/glob.js";

import URI from "../Type/URI.js";

// ============================================================================
// Types
// ============================================================================

/** Watch options recorded alongside a handle (`file:watch` options). */
export interface WatchRegistrationOptions {
	/** Whether the watcher recurses into subdirectories. */
	readonly recursive?: boolean;

	/** Glob patterns excluded from the watch. */
	readonly excludes?: readonly string[];
}

/** Typed body of one live Mountain watcher handle Container row. */
export interface WatchRegistrationBody {
	/** Normalized Mountain handle (`string` form). */
	readonly handle: string;

	/** URI passed to `watch` (root scheme/authority/path). */
	readonly root: URI;

	/** Normalized URI path of `root`, used for containment checks. */
	readonly rootPath: string;

	/** Whether events in subdirectories of the root are delivered. */
	readonly recursive: boolean;

	/** Non-empty exclude glob patterns. */
	readonly excludes: readonly string[];
}

export interface WatchRegistrationKind extends Kind {
	readonly Body: WatchRegistrationBody;

	readonly Name: "WatchRegistration";

	readonly Facets: NoFacets;
}

/** One live Mountain watcher handle correlated with its watch root. */
export type WatchRegistration = Container<WatchRegistrationKind>;

const CreateWatchRegistration = (
	Body: WatchRegistrationBody,
): WatchRegistration =>
	CreateContainer<WatchRegistrationKind>(
		`WatchRegistration:${Body.handle}`,

		Body,
	);

/** Typed body of one workbench file-change Container row. */
export interface WatchFileChangeBody {
	/** Resource URI of the changed file or directory. */
	readonly resource: URI;

	/** VS Code `FileChangeType` value. */
	readonly type: number;
}

export interface WatchFileChangeKind extends Kind {
	readonly Body: WatchFileChangeBody;

	readonly Name: "WatchFileChange";

	readonly Facets: NoFacets;
}

/** One workbench `IFileChange` (`FileChangeType`: 0 updated, 1 added, 2 deleted). */
export type WatchFileChange = Container<WatchFileChangeKind>;

const CreateWatchFileChange = (
	resource: URI,

	type: number,
): WatchFileChange =>
	CreateContainer<WatchFileChangeKind>(
		`WatchFileChange:${type}:${resource.toString()}`,

		{ resource, type },
	);

// ============================================================================
// Registry State
// ============================================================================

const WatchRegistrations = (): Map<string, WatchRegistration> =>
	EnsureExtensionHostSession().WatchRegistrations;

const GlobCache = new Map<string, ParsedPattern>();

// ============================================================================
// Handle Registry
// ============================================================================

/**
 * Normalize a Mountain handle (`string` or finite `number`) to its registry key.
 */
export const NormalizeWatchHandle = (Value: unknown): string | undefined => {
	if (typeof Value === "string") return Value.length > 0 ? Value : undefined;

	if (typeof Value === "number" && Number.isFinite(Value)) {
		return String(Value);
	}

	return undefined;
};

/**
 * Record `handle -> { root, recursive, excludes }` for one `file:watch`
 * registration. Returns the stored registration (used to forget exactly this
 * entry on dispose) or `undefined` when the handle or root is unusable.
 */
export const RecordWatchHandle = (
	Handle: unknown,

	Root: URI,

	Options?: WatchRegistrationOptions,
): WatchRegistration | undefined => {
	const Key = NormalizeWatchHandle(Handle);

	if (Key === undefined) return undefined;

	let RootPath: string;

	try {
		RootPath = NormalizeURIPath(Root.path);
	} catch {
		return undefined;
	}

	const Registration: WatchRegistration = CreateWatchRegistration({
		excludes: [...(Options?.excludes ?? [])].filter(
			(Pattern): Pattern is string =>
				typeof Pattern === "string" && Pattern.length > 0,
		),

		handle: Key,

		recursive: Options?.recursive ?? true,

		root: Root,

		rootPath: RootPath,
	});

	WatchRegistrations().set(Key, Registration);

	return Registration;
};

/**
 * Remove a watch registration. Accepts the exact `WatchRegistration` returned
 * by `RecordWatchHandle` (removes only when it is still current, so a stale
 * disposal cannot evict a newer watcher that reused the handle) or a raw
 * handle string/number.
 */
export const ForgetWatchHandle = (
	RegistrationOrHandle: WatchRegistration | string | number | undefined,
): boolean => {
	if (RegistrationOrHandle === undefined) return false;

	if (typeof RegistrationOrHandle === "object") {
		const Current = WatchRegistrations();

		if (Current.get(RegistrationOrHandle.Body.handle) !== RegistrationOrHandle)
			return false;

		return Current.delete(RegistrationOrHandle.Body.handle);
	}

	const Key = NormalizeWatchHandle(RegistrationOrHandle);

	return Key !== undefined ? WatchRegistrations().delete(Key) : false;
};

/** Look up the watch registration for a raw or normalized handle. */
export const LookupWatchHandle = (
	Handle: unknown,
): WatchRegistration | undefined => {
	const Key = NormalizeWatchHandle(Handle);

	return Key !== undefined ? WatchRegistrations().get(Key) : undefined;
};

/** Whether any watch handle metadata is currently registered. */
export const HasWatchMetadata = (): boolean => WatchRegistrations().size > 0;

/** Snapshot of all current watch registrations. */
export const ListWatchHandles = (): readonly WatchRegistration[] =>
	Array.from(WatchRegistrations().values());

/** Clear the current session's watch registrations and cached globs (host teardown and tests; a new extension-host port clears the whole shared session). */
export const ResetWatchRegistry = (): void => {
	WatchRegistrations().clear();

	GlobCache.clear();
};

// ============================================================================
// Path / Glob Helpers
// ============================================================================

const IsWindowsDriveURIPath = (Path: string): boolean =>
	/^\/[A-Za-z]:(\/|$)/.test(Path);

const IsAbsolutePath = (Path: string): boolean =>
	Path.startsWith("/") ||
	Path.startsWith("\\\\") ||
	/^[A-Za-z]:[\\/]/.test(Path);

const NormalizeSlashes = (Value: string): string => {
	let Path = Value.replace(/\\/g, "/");

	const Unc = Path.startsWith("//");

	Path = Path.replace(/\/{2,}/g, "/");

	if (Unc) Path = `/${Path}`;

	return Path;
};

/** Normalize a URI path for containment/relative-path comparisons. */
const NormalizeURIPath = (Value: string): string => {
	let Path = NormalizeSlashes(Value);

	if (Path.length === 0) return "/";

	if (Path.length > 1 && Path.endsWith("/")) {
		// Keep filesystem roots (`/`, `/C:/`) as-is; strip trailing slashes
		// from ordinary directories.
		if (!/^\/[A-Za-z]:\/$/.test(Path)) Path = Path.slice(0, -1);
	}

	return Path;
};

const JoinFSPath = (Base: string, Relative: string): string => {
	return `${Base.replace(/\\/g, "/").replace(/\/+$/, "")}/${Relative.replace(/\\/g, "/").replace(/^\/+/, "")}`;
};

const IgnoreCaseForRoot = (Root: URI): boolean =>
	IsWindowsDriveURIPath(Root.path) || Root.authority !== "";

const PathHasPrefix = (
	Path: string,

	Root: string,

	IgnoreCase: boolean,
): boolean => {
	const Candidate = IgnoreCase ? Path.toLowerCase() : Path;

	const Base = IgnoreCase ? Root.toLowerCase() : Root;

	if (Candidate === Base) return true;

	return Candidate.startsWith(Base.endsWith("/") ? Base : `${Base}/`);
};

const RelativeToRoot = (Path: string, Root: string): string => {
	if (Path.length <= Root.length) return "";

	return Path.slice(Root.endsWith("/") ? Root.length : Root.length + 1);
};

/** Compile a VS Code-style glob through upstream `glob.parse`. */
const CompileGlob = (Pattern: string, IgnoreCase: boolean): ParsedPattern => {
	const CacheKey = `${IgnoreCase ? "i" : "s"}:${Pattern}`;

	const Cached = GlobCache.get(CacheKey);

	if (Cached !== undefined) return Cached;

	const Matcher = ParseGlob(Pattern, { ignoreCase: IgnoreCase });

	if (GlobCache.size >= 256) GlobCache.clear();

	GlobCache.set(CacheKey, Matcher);

	return Matcher;
};

const IsExcluded = (
	RelativePath: string,

	Excludes: readonly string[],

	IgnoreCase: boolean,
): boolean => {
	if (RelativePath.length === 0 || Excludes.length === 0) return false;

	for (const Raw of Excludes) {
		const Pattern = Raw.replace(/\\/g, "/").replace(/^\.\//, "");

		if (Pattern.length === 0) continue;

		if (CompileGlob(Pattern, IgnoreCase)(RelativePath)) return true;
	}

	return false;
};

/** Build a `file:` URI for an absolute Mountain watcher path through VS Code `URI.file`. */
const FileURIOfPath = (Path: string): URI | undefined => {
	try {
		return URI.file(Path);
	} catch {
		return undefined;
	}
};

// ============================================================================
// Payload Mapping
// ============================================================================

const FileChangeTypeOf = (Kind: string): number | undefined => {
	switch (Kind) {
		case "change":
		case "changed":
		case "updated":
			return 0;

		case "create":
		case "created":
		case "added":
			return 1;

		case "delete":
		case "deleted":
		case "removed":
			return 2;

		default:
			return undefined;
	}
};

const IsRenameKind = (Kind: string): boolean =>
	Kind === "rename" ||
	Kind === "renamed" ||
	Kind === "move" ||
	Kind === "moved";

const ReadString = (...Values: unknown[]): string | undefined => {
	for (const Value of Values) {
		if (typeof Value === "string" && Value.length > 0) return Value;
	}

	return undefined;
};

/**
 * Map a filesystem path to a URI resource relative to `Registration.root`,
 * dropping paths outside the watch root, nested paths for non-recursive
 * watches and excluded globs.
 */
const MapPathToResource = (
	Path: string,

	Registration: WatchRegistration,
): URI | undefined => {
	const EventURI = FileURIOfPath(
		IsAbsolutePath(Path)
			? Path
			: JoinFSPath(Registration.Body.root.fsPath, Path),
	);

	if (EventURI === undefined) return undefined;

	const ResourcePath = NormalizeURIPath(EventURI.path);

	const RootPath = Registration.Body.rootPath;

	const IgnoreCase = IgnoreCaseForRoot(Registration.Body.root);

	if (!PathHasPrefix(ResourcePath, RootPath, IgnoreCase)) return undefined;

	const Relative = RelativeToRoot(ResourcePath, RootPath);

	if (!Registration.Body.recursive && Relative.includes("/")) return undefined;

	if (IsExcluded(Relative, Registration.Body.excludes, IgnoreCase)) {
		return undefined;
	}

	try {
		// Keep the watched root's scheme/authority; only the path changes.
		return Registration.Body.root.with({ path: ResourcePath });
	} catch {
		return EventURI;
	}
};

const ResourceWithinRegistration = (
	Resource: URI,

	Registration: WatchRegistration,
): boolean => {
	const Root = Registration.Body.root;

	if (Resource.scheme !== Root.scheme) return false;

	if (Resource.authority.toLowerCase() !== Root.authority.toLowerCase()) {
		return false;
	}

	const ResourcePath = NormalizeURIPath(Resource.path);

	const RootPath = Registration.Body.rootPath;

	const IgnoreCase = IgnoreCaseForRoot(Root);

	if (!PathHasPrefix(ResourcePath, RootPath, IgnoreCase)) return false;

	const Relative = RelativeToRoot(ResourcePath, RootPath);

	if (!Registration.Body.recursive && Relative.includes("/")) return false;

	if (IsExcluded(Relative, Registration.Body.excludes, IgnoreCase)) {
		return false;
	}

	return true;
};

/** Whether a string carries a URI scheme (not a Windows drive letter). */
const HasURIScheme = (Value: string): boolean => {
	const Colon = Value.indexOf(":");

	return (
		Colon > 0 &&
		IsURISchemeSyntax(Value.slice(0, Colon)) &&
		!/^[A-Za-z]:[\\/]/.test(Value)
	);
};

/** Revive one `IFileChange.resource` (URI string, URIComponents or path). */
const ReviveChangeResource = (
	Resource: unknown,

	Registration: WatchRegistration | undefined,
): URI | undefined => {
	if (typeof Resource === "string" && Resource.length > 0) {
		if (IsAbsolutePath(Resource) || /^[A-Za-z]:[\\/]/.test(Resource)) {
			return Registration !== undefined
				? MapPathToResource(Resource, Registration)
				: FileURIOfPath(Resource);
		}

		if (!HasURIScheme(Resource)) {
			return Registration !== undefined
				? MapPathToResource(Resource, Registration)
				: undefined;
		}

		try {
			return URI.parse(Resource);
		} catch {
			return undefined;
		}
	}

	if (Resource && typeof Resource === "object") {
		try {
			return URI.revive(Resource as any) ?? URI.from(Resource as any);
		} catch {
			try {
				return URI.from(Resource as any);
			} catch {
				return undefined;
			}
		}
	}

	return undefined;
};

const DedupeChanges = (
	Changes: readonly WatchFileChange[],
): WatchFileChange[] => {
	const Seen = new Set<string>();

	const Unique: WatchFileChange[] = [];

	for (const Change of Changes) {
		const Key = `${Change.Body.type}|${Change.Body.resource.toString()}`;

		if (Seen.has(Key)) continue;

		Seen.add(Key);

		Unique.push(Change);
	}

	return Unique;
};

/**
 * Map one `sky://vfs/fileChange` payload to workbench `IFileChange`s for
 * `Scheme`, correlating watcher events with the watch root registered for
 * their handle. See the module contract for the legacy fallback.
 */
export const MapWatchFileChanges = (
	Payload: unknown,

	Scheme: string,
): WatchFileChange[] => {
	if (!Payload || typeof Payload !== "object") return [];

	const Obj = Payload as Record<string, unknown>;

	const Handle = NormalizeWatchHandle(Obj["handle"]);

	const CurrentRegistrations = WatchRegistrations();

	const Registration =
		Handle !== undefined ? CurrentRegistrations.get(Handle) : undefined;

	const HasMetadata = CurrentRegistrations.size > 0;

	const Mapped: WatchFileChange[] = [];

	// Provider batch: `{ handle, changes: [{ resource, type }] }`.
	const RawChanges = Obj["changes"];

	if (Array.isArray(RawChanges)) {
		// While metadata exists, only events for a known watcher handle are
		// forwarded; an unknown handle belongs to another watcher.
		if (HasMetadata && Registration === undefined) return [];

		const Seen = new Set<string>();

		for (const Change of RawChanges) {
			if (!Change || typeof Change !== "object") continue;

			const Raw = Change as { resource?: unknown; type?: unknown };

			if (typeof Raw.type !== "number" || !Number.isFinite(Raw.type)) {
				continue;
			}

			const Resource = ReviveChangeResource(Raw.resource, Registration);

			if (Resource === undefined || Resource.scheme !== Scheme) {
				continue;
			}

			if (
				Registration !== undefined &&
				!ResourceWithinRegistration(Resource, Registration)
			) {
				continue;
			}

			const Key = `${Raw.type}|${Resource.toString()}`;

			if (Seen.has(Key)) continue;

			Seen.add(Key);

			Mapped.push(CreateWatchFileChange(Resource, Raw.type));
		}

		return Mapped;
	}

	// While metadata exists, only events for a known watcher handle are
	// forwarded; an unknown handle belongs to another watcher. With an empty
	// registry, fall through to the legacy uncorrelated mapping.
	if (HasMetadata && Registration === undefined) return [];

	// Watcher event: `{ handle, kind, path }` (optionally with rename fields).
	const Kind =
		typeof Obj["kind"] === "string" ? Obj["kind"].toLowerCase() : "";

	const MapPath = (Path: string): URI | undefined => {
		if (Registration !== undefined) {
			const Resource = MapPathToResource(Path, Registration);

			if (Resource === undefined || Resource.scheme !== Scheme) {
				return undefined;
			}

			return Resource;
		}

		// Legacy fallback: no handle metadata exists anywhere.
		if (Scheme !== "file") return undefined;

		return FileURIOfPath(Path);
	};

	if (IsRenameKind(Kind)) {
		const OldPath = ReadString(
			Obj["oldPath"],

			Obj["from"],

			Obj["fromPath"],

			Obj["previousPath"],

			Obj["oldUri"],

			Obj["sourcePath"],
		);

		const NewPath = ReadString(
			Obj["path"],

			Obj["to"],

			Obj["toPath"],

			Obj["newPath"],

			Obj["newUri"],

			Obj["destinationPath"],
		);

		if (OldPath !== undefined) {
			const OldResource = MapPath(OldPath);

			if (OldResource !== undefined) {
				Mapped.push(CreateWatchFileChange(OldResource, 2));
			}
		}

		if (NewPath !== undefined) {
			const NewResource = MapPath(NewPath);

			if (NewResource !== undefined) {
				Mapped.push(CreateWatchFileChange(NewResource, 1));
			}
		}

		return DedupeChanges(Mapped);
	}

	const Type = FileChangeTypeOf(Kind);

	if (Type === undefined) return [];

	const Path = ReadString(Obj["path"], Obj["oldPath"], Obj["fromPath"]);

	if (Path === undefined) return [];

	const Resource = MapPath(Path);

	if (Resource !== undefined) {
		Mapped.push(CreateWatchFileChange(Resource, Type));
	}

	return Mapped;
};
