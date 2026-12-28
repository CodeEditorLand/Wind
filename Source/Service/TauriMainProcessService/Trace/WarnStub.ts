/** Report in dev builds, once per channel, that `Channel.Method` returned a static stub. */

import State from "../State.js";

import _DevLogForward from "./_DevLogForward.js";

declare const __DEV__: boolean | undefined;

export default (Channel: string, Method: string): void => {

	try {
		if (!(typeof __DEV__ !== "undefined" && __DEV__)) return;

		if (State.WarnedStubChannels.has(Channel)) return;

		State.WarnedStubChannels.add(Channel);

		_DevLogForward(
			"channel-stub",

			`stub channel=${Channel} method=${Method} (deliberate static response)`,
		);
	} catch {}
};
