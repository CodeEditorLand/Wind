/** Options for the ServerWS client. */

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

import type WebSocketConstructor from "./WebSocketConstructor.js";

export default interface Interface {
	readonly WebSocket?: WebSocketConstructor | undefined;

	readonly Wrap?: ((Bytes: Uint8Array) => VSBufferLike) | undefined;
}
