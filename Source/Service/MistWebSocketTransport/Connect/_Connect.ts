/** Open one WebSocket connection and wire its message, close and error handlers. */

import {
	WEB_SOCKET_ERROR_FIELD,
	WEB_SOCKET_ID_FIELD,
	WEB_SOCKET_RESULT_FIELD,
} from "@codeeditorland/common/Generated/TransportPolicy/Constants.js";

import {
	DecodeBoundaryJSON,
	ExpectRecord,
} from "@codeeditorland/common/Target/Function/Boundary.js";

import State from "../State.js";

import _ClearTimer from "../Timer/_ClearTimer.js";

import _DrainPending from "../Timer/_DrainPending.js";

import _ScheduleReconnect from "../Timer/_ScheduleReconnect.js";

import _ExtractID from "../Trace/_ExtractID.js";

import _Trace from "../../../Function/TraceMark.js";

import _WarnMalformedReply from "../Trace/_WarnMalformedReply.js";

export default (): void => {
	if (!State.config || State.dead) return;

	const { port, secret } = State.config;

	try {
		const Ws = new WebSocket(
			`ws://127.0.0.1:${port}/?secret=${encodeURIComponent(secret)}`,

			[secret],
		);

		Ws.onopen = () => {
			State.ws = Ws;

			State.reconnectAttempts = 0;

			_Trace("mist-ws", "connected");
		};

		Ws.onmessage = (Ev: MessageEvent<string>) => {
			const Raw = Ev.data;

			let Envelope: Record<string, unknown>;

			try {
				const Decoded = DecodeBoundaryJSON(Raw);

				if (!Decoded.Accept) throw new Error("malformed reply");

				Envelope = ExpectRecord(
					Decoded.Value,

					"MistEnvelope",

					undefined,

					{ UnknownFields: "Keep" },
				);
			} catch (_ParseError) {
				// Malformed reply: never silent, but rate-limited against a flood.
				const ID = _ExtractID(Raw);

				_WarnMalformedReply(
					Raw,

					ID === null ? undefined : State.methods.get(ID),

					ID,
				);

				return;
			}

			let DispatchID: number | null = null;

			let DispatchMethod: string | undefined = undefined;

			try {
				DispatchID = (Envelope[WEB_SOCKET_ID_FIELD] ?? null) as
					number | null;

				if (DispatchID === null) return;

				const MethodName = State.pending.get(DispatchID);

				if (!MethodName) return;

				DispatchMethod = State.methods.get(DispatchID);

				State.pending.delete(DispatchID);

				State.methods.delete(DispatchID);

				_ClearTimer(DispatchID);

				if (Envelope[WEB_SOCKET_ERROR_FIELD] !== undefined)
					MethodName(
						undefined,

						String(Envelope[WEB_SOCKET_ERROR_FIELD]),
					);
				else MethodName(Envelope[WEB_SOCKET_RESULT_FIELD] ?? null);
			} catch (_DispatchError) {
				// A dispatch/callback fault keeps the socket alive; warn, no reconnect.
				_WarnMalformedReply(Raw, DispatchMethod, DispatchID);
			}
		};

		Ws.onclose = () => {
			State.ws = null;

			_DrainPending("WebSocket connection closed");

			_ScheduleReconnect();
		};

		Ws.onerror = () => {};
	} catch {
		_ScheduleReconnect();
	}
};
