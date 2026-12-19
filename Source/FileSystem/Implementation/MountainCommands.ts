/**
 * @module FileSystem/Implementation/MountainCommands
 *
 * Mountain IPC command names for file-system operations. Every value is read
 * from the generated `IPC/Channel.ts` mirror of
 * `Element/Common/Configuration/Source/IPC/Channel.rs`; no wire string is
 * spelled here.
 */

import Channel from "../../IPC/Channel.js";

export const MountainCommands = {
	COPY: Channel.FileCopy,

	DELETE: Channel.FileDelete,

	MKDIR: Channel.FileMkdir,

	MOVE: Channel.FileMove,

	/** Mountain has no separate `rmdir`; delete handles both files and dirs. */
	READ: Channel.FileRead,

	READDIR: Channel.FileReaddir,

	RMDIR: Channel.FileDelete,

	STAT: Channel.FileStat,

	UNWATCH: Channel.FileUnwatch,

	WATCH: Channel.FileWatch,

	WRITE: Channel.FileWrite,
} as const;
