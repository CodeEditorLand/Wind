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
	READ: Channel.FileRead,

	WRITE: Channel.FileWrite,

	STAT: Channel.FileStat,

	DELETE: Channel.FileDelete,

	/** Mountain has no separate `rmdir`; delete handles both files and dirs. */
	RMDIR: Channel.FileDelete,

	MKDIR: Channel.FileMkdir,

	READDIR: Channel.FileReaddir,

	COPY: Channel.FileCopy,

	MOVE: Channel.FileMove,

	WATCH: Channel.FileWatch,

	UNWATCH: Channel.FileUnwatch,
} as const;
