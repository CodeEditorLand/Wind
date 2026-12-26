/** Report in dev builds, once per channel, that `Channel.Method` returned a static stub. */

import State from "../State.js";

import _DevLogForward from "./_DevLogForward.js";

export default (Channel: string, Method: string): void => {

	try {
		if (!(import.meta as any).env?.DEV) return;

		if (State.WarnedStubChannels.has(Channel)) return;

		State.WarnedStubChannels.add(Channel);

		_DevLogForward(
			"channel-stub",

			`stub channel=${Channel} method=${Method} (deliberate static response)`,
		);
	} catch {}
};
