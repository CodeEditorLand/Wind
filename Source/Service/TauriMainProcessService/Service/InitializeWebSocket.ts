/** Initialise the Mist WebSocket transport with `port` and `secret`. */

import * as MistWS from "../../MistWebSocketTransport.js";

export default (port: number, secret: string): void => {

	MistWS.Initialize(port, secret);
};
