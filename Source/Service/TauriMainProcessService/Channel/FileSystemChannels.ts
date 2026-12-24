/** Channels whose byte results are reshaped into `VSBuffer`-shaped objects for the workbench. */

import { LocalFileSystemChannel } from "../../Generated/IPCStat.js";

const Value: ReadonlySet<string> = new Set([
	LocalFileSystemChannel,
]);
export default Value;
