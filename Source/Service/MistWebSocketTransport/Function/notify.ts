/** Send a notification with a `null` id and ignore send failures. */

import {
	WEB_SOCKET_ID_FIELD,
	WEB_SOCKET_METHOD_FIELD,
	WEB_SOCKET_PARAMETERS_FIELD,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import { EncodeBoundaryJSON } from "@codeeditorland/common/Target/Function/Boundary.js";

import State from "../State.js";

import IsAvailable from "./IsAvailable.js";

export default (method: string, params: unknown[]): void => {
	if (!IsAvailable() || !State.ws) return;

	try {
		State.ws.send(
			EncodeBoundaryJSON({
				[WEB_SOCKET_ID_FIELD]: null,

				[WEB_SOCKET_METHOD_FIELD]: method,

				[WEB_SOCKET_PARAMETERS_FIELD]: params,
			}),
		);
	} catch {}
};
