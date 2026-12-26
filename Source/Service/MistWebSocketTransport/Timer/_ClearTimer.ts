/** Clear and forget the deadline handle for one request, if any. */

import State from "../State.js";

export default (ID: number): void => {

	const Timer = State.timers.get(ID);

	if (Timer !== undefined) {
		clearTimeout(Timer);

		State.timers.delete(ID);
	}
};
