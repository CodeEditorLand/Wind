/** Open one WebSocket connection and wire its message, close and error handlers. */

import State from "../State.js";

import _ClearTimer from "../Timer/_ClearTimer.js";

import _DrainPending from "../Timer/_DrainPending.js";

import _ExtractID from "../Trace/_ExtractID.js";

import _ScheduleReconnect from "../Timer/_ScheduleReconnect.js";

import _Trace from "../Trace/_Trace.js";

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

			let Envelope: {
				id?: number;

				result?: unknown;

				error?: string;
			};

			try {
				Envelope = JSON.parse(Raw) as {
					id?: number;

					result?: unknown;

					error?: string;
				};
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
				DispatchID = Envelope.id ?? null;

				if (DispatchID === null) return;

				const MethodName = State.pending.get(DispatchID);

				if (!MethodName) return;

				DispatchMethod = State.methods.get(DispatchID);

				State.pending.delete(DispatchID);

				State.methods.delete(DispatchID);

				_ClearTimer(DispatchID);

				if (Envelope.error !== undefined)

					MethodName(undefined, String(Envelope.error));

				else MethodName(Envelope.result ?? null);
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
