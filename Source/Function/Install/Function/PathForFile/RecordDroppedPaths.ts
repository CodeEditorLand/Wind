/** Record the host paths carried by one drag-drop payload. */

import State from "./State.js";

export default (Paths: readonly unknown[]): void => {

	for (const Path of Paths) {
		if (typeof Path === "string" && Path.length > 0)

			State.DroppedPaths.push(Path);
	}
};
