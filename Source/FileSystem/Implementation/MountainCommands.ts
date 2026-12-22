/**
 * # Wind/Source/FileSystem/Implementation/MountainCommands.ts: Mountain IPC command names for file-system operations.
 *
 * @module FileSystem/Implementation/MountainCommands
 *
 * ## Contract
 *
 * - Maps each operation (`COPY`, `DELETE`, `EXISTS`, `MKDIR`, `MOVE`, `READ`, `READDIR`, `RENAME`, `RMDIR`, `STAT`, `UNWATCH`, `WATCH`, `WRITE`) to a channel value read from the generated `IPC/Channel.ts` mirror of `Element/Common/Configuration/Source/IPC/Channel.rs`.
 * - `RMDIR` aliases `Channel.FileDelete` because Mountain has no separate `rmdir`.
 *
 * ## Limits
 *
 * - No wire string is spelled here; values change with the generated channel registry.
 */

import Channel from "../../IPC/Channel.js";

/** Mountain IPC command names keyed by file-system operation. */
export const MountainCommands = {

	COPY: Channel.FileCopy,

	DELETE: Channel.FileDelete,

	EXISTS: Channel.FileExists,

	MKDIR: Channel.FileMkdir,

	MOVE: Channel.FileMove,

	READ: Channel.FileRead,

	READDIR: Channel.FileReaddir,

	RENAME: Channel.FileRename,

	/** Mountain has no separate `rmdir`; delete handles both files and dirs. */
	RMDIR: Channel.FileDelete,

	STAT: Channel.FileStat,

	UNWATCH: Channel.FileUnwatch,

	WATCH: Channel.FileWatch,

	WRITE: Channel.FileWrite,
} as const;
