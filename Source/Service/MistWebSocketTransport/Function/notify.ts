/** Send a notification with a `null` id and ignore send failures. */

import { EncodeBoundaryJSON } from "@codeeditorland/common/Target/Function/Boundary.js";

import State from "../State.js";

import IsAvailable from "./IsAvailable.js";

export default (method: string, params: unknown[]): void => {
	if (!IsAvailable() || !State.ws) return;

	try {
		State.ws.send(EncodeBoundaryJSON({ id: null, method, params }));
	} catch {}
};
