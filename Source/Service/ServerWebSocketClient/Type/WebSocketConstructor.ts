/** Constructor signature for a WebSocket implementation. */

import type WebSocketLike from "./WebSocketLike.js";

type Type = new (
	URL: string,

	Protocols?: string | string[],
) => WebSocketLike;

export type { Type as default };
