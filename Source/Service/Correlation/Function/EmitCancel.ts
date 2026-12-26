/**
 * Send a `Cancel` envelope for `CorrelationId`.
 *
 * Fire-and-forget on purpose: a cancel must never delay the rejection it
 * accompanies, and a host without the Tauri invoke channel has nothing to
 * cancel. Mountain acknowledges the envelope by emitting a cancelled
 * completion on the same channel; this tier does not listen for it because the
 * caller's promise is already settled by `RequestWithCorrelation`.
 */

import CANCEL_CHANNEL from "../Value/CANCEL_CHANNEL.js";

import CANCEL_COMMAND from "../Value/CANCEL_COMMAND.js";

import type InvokeFn from "../Type/InvokeFn.js";

export default (
	Invoke: InvokeFn,

	CorrelationID: string,

	Reason: string,
): void => {

	try {
		void Invoke(CANCEL_COMMAND, {
			message: {
				channel: CANCEL_CHANNEL,

				data: {
					CorrelationId: CorrelationID,

					Kind: "Cancel",

					Reason,

					Type: "cancel",
				},

				sender: CANCEL_CHANNEL,

				timestamp: Date.now(),
			},
		}).catch(() => {});
	} catch {}
};
