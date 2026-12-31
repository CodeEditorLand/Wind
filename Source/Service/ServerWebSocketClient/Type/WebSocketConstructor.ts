/** Constructor signature for a WebSocket implementation. */

import type WebSocketLike from "./WebSocketLike.js";

type TypeWebSocketConstructor = new (
	URL: string,

	Protocols?: string | string[],
) => WebSocketLike;

export type { TypeWebSocketConstructor as default };
