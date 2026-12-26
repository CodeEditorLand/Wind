/** Send a notification with a `null` id and ignore send failures. */

import State from "../State.js";

import IsAvailable from "./IsAvailable.js";

export default (method: string, params: unknown[]): void => {

	if (!IsAvailable() || !State.ws) return;

	try {
		State.ws.send(JSON.stringify({ id: null, method, params }));
	} catch {}
};
