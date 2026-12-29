/**
 * Send one request under a fresh correlation id, and cancel it if the caller
 * walks away.
 *
 * - `Signal` (AbortSignal) and `Token` (VS Code-style cancellation token) are
 *   both watched; whichever fires first wins.
 * - `TimeoutMs` takes the same path, so a hung Mountain handler cancels
 *   instead of leaving the caller pending forever.
 * - A caller that is ALREADY cancelled sends nothing: there is no in-flight
 *   request for Mountain to stop, so the promise rejects without a cancel
 *   envelope.
 * - The returned promise never resolves after a cancel - the losing branch is
 *   folded into an outcome value, so no rejection is left unhandled.
 */

import {
	TAURI_CORRELATION_FIELD,
	TAURI_METHOD_FIELD,
	TAURI_ORIGIN_FIELD,
	TAURI_PARAMETERS_FIELD,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import { Origin } from "@codeeditorland/common/Target/Function/Origin.js";

import type Cancellation from "../Type/Cancellation.js";

import type InvokeFn from "../Type/InvokeFn.js";

import REQUEST_COMMAND from "../Value/REQUEST_COMMAND.js";

import EmitCancel from "./EmitCancel.js";

import NextCorrelationID from "./NextCorrelationID.js";

import RequestWithCancellation from "./RequestWithCancellation.js";

export default async <T>(
	Invoke: InvokeFn,

	Method: string,

	Params: unknown[],

	Options: Cancellation = {},
): Promise<T> => {
	const CorrelationID = NextCorrelationID();

	// `correlationID` is a sibling of `method`/`params`: Tauri deserialises
	// command arguments by name, so the handler's positional `params` array
	// is untouched and the field is available to the Rust side as a fourth
	// (optional) argument.
	return RequestWithCancellation(
		CorrelationID,

		Options,

		() =>
			Invoke(REQUEST_COMMAND, {
				// Typed origin stamp: this request entered through Wind's renderer.
				[TAURI_ORIGIN_FIELD]: Origin.Wind,

				[TAURI_CORRELATION_FIELD]: CorrelationID,

				[TAURI_METHOD_FIELD]: Method,

				[TAURI_PARAMETERS_FIELD]: Params,
			}) as Promise<T>,

		(Reason) => EmitCancel(Invoke, CorrelationID, Reason),
	);
};
