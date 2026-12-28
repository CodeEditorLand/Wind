/** Fail every pending call with `Reason`, clearing its timer and method record. */

import State from "../State.js";

import _ClearTimer from "./_ClearTimer.js";

export default (Reason: string): void => {

	if (State.pending.size > 0)

		console.warn(
			`[MistWS] draining ${State.pending.size} pending call(s): ${Reason}`,
		);

	for (const ID of [...State.pending.keys()]) {
		_ClearTimer(ID);

		State.methods.delete(ID);
	}

	for (const MethodName of State.pending.values())

		MethodName(undefined, Reason);

	State.pending.clear();
};
