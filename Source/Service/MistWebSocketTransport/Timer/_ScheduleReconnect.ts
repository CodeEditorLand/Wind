/** Schedule the next reconnect, or mark the transport dead after `_DeadAfterMs`. */

import State from "../State.js";

import { ScheduleTimeout } from "@codeeditorland/common/Target/Function/Clock.js";

import _BackoffMs from "../Trace/_BackoffMs.js";

import _Connect from "../Connect/_Connect.js";

import _DeadAfterMs from "../Value/_DeadAfterMs.js";

import _DrainPending from "./_DrainPending.js";

export default (): void => {

	if (State.dead || !State.config) return;

	if (State.reconnectAttempts === 0)

		State.reconnectStart = State.clock.Uptime();

	State.reconnectAttempts++;

	if (State.clock.Uptime() - State.reconnectStart >= _DeadAfterMs) {
		State.dead = true;

		_DrainPending("MistWS dead after 30s of failed reconnect");

		return;
	}

	State.reconnectTimer = ScheduleTimeout(
		State.clock,

		_Connect,

		_BackoffMs(),
	);
};
