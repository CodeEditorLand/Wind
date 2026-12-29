/** Set the connection target and open the first connection; ignored after the first call. */

import _Connect from "../Connect/_Connect.js";

import State from "../State.js";

export default (port: number, secret: string): void => {
	if (State.config) return;

	State.config = { port, secret };

	State.dead = false;

	State.reconnectAttempts = 0;

	_Connect();
};
