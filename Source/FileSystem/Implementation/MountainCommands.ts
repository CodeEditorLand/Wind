/**
 * # Wind/Source/FileSystem/Implementation/MountainCommands.ts: Mountain IPC command names for file-system operations.
 *
 * @module FileSystem/Implementation/MountainCommands
 *
 * ## Contract
 *
 * - Maps each operation (`COPY`, `DELETE`, `EXISTS`, `MKDIR`, `MOVE`, `READ`, `READBINARY`, `READDIR`, `REALPATH`, `RENAME`, `RENAMEFILEATOMIC`, `RMDIR`, `STAT`, `UNWATCH`, `WATCH`, `WRITE`, `WRITEBINARY`) to a channel value read from the generated `IPC/Channel.Table.ts` mirror (re-exported by `IPC/Channel.ts`) of `Element/Common/Configuration/Source/Workbench/IPC/Channel.rs`.
 * - `RMDIR` aliases `Channel.FileDelete` because Mountain has no separate `rmdir`.
 *
 * ## Limits
 *
 * - No wire string is spelled here; values change with the generated channel registry.
 */

import Channel from "../../IPC/Channel.js";

/** Mountain IPC command names keyed by file-system operation. */
const Value = {
	COPY: Channel.FileCopy,

	DELETE: Channel.FileDelete,

	EXISTS: Channel.FileExists,

	MKDIR: Channel.FileMkdir,

	MOVE: Channel.FileMove,

	READ: Channel.FileRead,

	READBINARY: Channel.FileReadBinary,

	READDIR: Channel.FileReaddir,

	REALPATH: Channel.FileRealpath,

	RENAME: Channel.FileRename,

	RENAMEFILEATOMIC: Channel.FileRenameFileAtomic,

	/** Mountain has no separate `rmdir`; delete handles both files and dirs. */
	RMDIR: Channel.FileDelete,

	STAT: Channel.FileStat,

	UNWATCH: Channel.FileUnwatch,

	WATCH: Channel.FileWatch,

	WRITE: Channel.FileWrite,

	WRITEBINARY: Channel.FileWriteBinary,
} as const;

export default Value;
