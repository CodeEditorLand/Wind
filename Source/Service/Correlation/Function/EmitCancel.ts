/**
 * Send a `Cancel` envelope for `CorrelationID` on Wind's channel.
 *
 * Fire-and-forget on purpose: a cancel must never delay the rejection it
 * accompanies, and a host without the Tauri invoke channel has nothing to
 * cancel. The shared envelope owner is `Common/TypeScript/Function/EmitCancel.ts`.
 */

import { EmitCancel as EmitCancelEnvelope } from "@codeeditorland/common/Target/Function/EmitCancel.js";

import type InvokeFn from "../Type/InvokeFn.js";

import CANCEL_CHANNEL from "../Value/CANCEL_CHANNEL.js";

export default (
	Invoke: InvokeFn,

	CorrelationID: string,

	Reason: string,
): void => EmitCancelEnvelope(Invoke, CANCEL_CHANNEL, CorrelationID, Reason);
