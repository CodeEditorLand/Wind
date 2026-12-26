/** Set the connection target and open the first connection; ignored after the first call. */

import State from "../State.js";

import _Connect from "../Connect/_Connect.js";

export default (port: number, secret: string): void => {

	if (State.config) return;

	State.config = { port, secret };

	State.dead = false;

	State.reconnectAttempts = 0;

	_Connect();
};
