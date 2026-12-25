/** File-system commands whose errors are wrapped with a VS Code `code` and `fileOperationResult`. */

import { FileStat } from "../../Generated/IPCStat.js";

const Value = new Set([
	FileStat.Command,

	"readFile",

	"writeFile",

	"readdir",

	"mkdir",

	"delete",

	"rename",

	"renameFileAtomic",

	"copy",

	"open",

	"close",

	"read",

	"write",

	"realpath",

	"cloneFile",
]);

export default Value;
