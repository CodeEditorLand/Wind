/** Clear the reconnect timer and dead flag, then reconnect to the configured target. */

import State from "../State.js";

import _Connect from "../Connect/_Connect.js";

export default (): void => {

	if (!State.config) return;

	if (State.reconnectTimer !== null) {
		clearTimeout(State.reconnectTimer);

		State.reconnectTimer = null;
	}

	State.dead = false;

	State.reconnectAttempts = 0;

	State.reconnectStart = 0;

	_Connect();
};
