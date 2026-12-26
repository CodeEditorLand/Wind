/** File metadata, matching VS Code's IStat shape. */

import type FileType from "../../FileType.js";

export default interface Interface {

	/** Entry kind from `FileType`. */
	type: FileType;

	/** Creation time in milliseconds since the epoch. */
	ctime: number;

	/** Last modification time in milliseconds since the epoch. */
	mtime: number;

	/** Size in bytes. */
	size: number;

	/** Whether the entry is read-only. */
	readonly?: boolean;

	/** Optional POSIX permission bits. */
	permissions?: number;
}
