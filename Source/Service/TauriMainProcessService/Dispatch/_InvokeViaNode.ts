// Forward a call to Cocoon's Node.js runtime via Mountain's `cocoon:request`
// bridge. Mountain relays the call over gRPC to Cocoon, which owns the
// Node.js implementation (extension host namespaces, workspace state, etc.).
// Rejects with `IPCChannelError` when the dispatch transport is unavailable
// (non-Tauri env) and rethrows a failed request instead of resolving an empty ack.
//
// The correlation id rides along so a cancel names this request; Cocoon does
// not honour it yet. A cancellation is re-thrown, never folded into undefined.
/** Send `Method` to Cocoon through `cocoon:request` via `Dispatch`, rejecting when the transport is unavailable or the call fails. */

import WarnFailure from "../Trace/WarnFailure.js";

import _DispatchAvailable from "../Tier/_DispatchAvailable.js";

import type { Cancellation } from "../../Correlation.js";

import { CancelledError } from "../../Correlation.js";

import type { MountainDispatch } from "../../../Transport/MountainDispatch.js";

import IPCChannelError from "../../../Types/Error/IPCChannelError.js";

import Channel from "../../../IPC/Channel.js";

export default async (
	Dispatch: MountainDispatch,

	Method: string,

	Params: unknown[],

	Options: Cancellation = {},
): Promise<unknown> => {

	if (!_DispatchAvailable(Dispatch)) {
		throw new IPCChannelError(
			Method,

			"no Tauri IPC invoke available (Cocoon backend unreachable)",
		);
	}

	try {
		return await Dispatch.Request(
			Channel.CocoonRequest,

			[Method, Params.length === 1 ? Params[0] : Params],

			Options,
		);
	} catch (Error) {
		if (Error instanceof CancelledError) throw Error;

		WarnFailure(`_InvokeViaNode ${Method}`, Error);

		throw Error;
	}
};
