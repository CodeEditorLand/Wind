/** Backoff delay for the current reconnect attempt, clamped to the last step. */

import State from "../State.js";

import _BackoffSteps from "../Value/_BackoffSteps.js";

export default (): number => {

	const Index = Math.min(State.reconnectAttempts, _BackoffSteps.length - 1);

	return _BackoffSteps[Index]!;
};
