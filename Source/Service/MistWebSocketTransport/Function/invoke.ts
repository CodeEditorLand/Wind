/** Send one RPC and resolve with the peer's reply, or reject on timeout or send failure. */

import {
	WEB_SOCKET_ID_FIELD,
	WEB_SOCKET_METHOD_FIELD,
	WEB_SOCKET_PARAMETERS_FIELD,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import {
	TransportCarrier,
	ResolveTransportCarrier,
} from "@codeeditorland/common/Generated/TransportPolicy/Policy.js";

import { EncodeBoundaryJSON } from "@codeeditorland/common/Target/Function/Boundary.js";

import { ScheduleTimeout } from "@codeeditorland/common/Target/Function/Clock.js";

import {
	DiagnosticEvent,
	RecordDiagnosticDefault,
} from "@codeeditorland/common/Target/Function/RecordDiagnostic.js";

import MistTimeoutError from "../Error/MistTimeoutError.js";

import State from "../State.js";

import _ClearTimer from "../Timer/_ClearTimer.js";

import _ResolveTimeoutMs from "../Timer/_ResolveTimeoutMs.js";

import IsAvailable from "./IsAvailable.js";

/** Concurrent pending calls the WebSocket carrier accepts before refusing. */
const MaxPending = ResolveTransportCarrier(TransportCarrier.WebSocket).Capacity;

export default (
	method: string,

	params: unknown[],

	TimeoutMs?: number,
): Promise<unknown> => {
	return new Promise((Resolve, Reject) => {
		if (!IsAvailable() || !State.ws) {
			RecordDiagnosticDefault(
				DiagnosticEvent.MistInvokeDisconnected,

				{ method },
			);

			Reject(new Error("MistWS: not connected"));

			return;
		}

		if (State.pending.size >= MaxPending) {
			Reject(new Error("MistWS: pending request limit reached"));

			return;
		}

		const ID = State.nextID++;

		const EffectiveTimeoutMs = _ResolveTimeoutMs(TimeoutMs);

		const Timer = ScheduleTimeout(
			State.clock,

			() => {
				if (!State.pending.has(ID)) return;

				State.pending.delete(ID);

				State.methods.delete(ID);

				State.timers.delete(ID);

				RecordDiagnosticDefault(
					DiagnosticEvent.MistRequestTimeout,

					{ id: ID, method, timeoutMs: EffectiveTimeoutMs },
				);

				Reject(new MistTimeoutError(method, ID, EffectiveTimeoutMs));
			},

			EffectiveTimeoutMs,
		);

		State.pending.set(ID, (Result, Err) => {
			_ClearTimer(ID);

			if (Err !== undefined) Reject(new Error(Err));
			else Resolve(Result);
		});

		State.methods.set(ID, method);

		State.timers.set(ID, Timer);

		try {
			State.ws.send(
				EncodeBoundaryJSON({
					[WEB_SOCKET_ID_FIELD]: ID,

					[WEB_SOCKET_METHOD_FIELD]: method,

					[WEB_SOCKET_PARAMETERS_FIELD]: params,
				}),
			);
		} catch (E) {
			State.pending.delete(ID);

			State.methods.delete(ID);

			_ClearTimer(ID);

			Reject(E instanceof Error ? E : new Error(String(E)));
		}
	});
};
