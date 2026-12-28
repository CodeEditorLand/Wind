/**
 * # Wind/Source/Function/MessagePort/AcquireExtensionHostPort: Cocoon-backed extension-host MessagePort
 *
 * ## Contract
 *
 * - `Acquire(ResponseChannel, Nonce)`: for the extension-host handshake channel only, creates a MessagePort pair, posts `port2` to the window under `Nonce`, and drives VS Code's Ready/Initialized handshake on `port1`.
 * - Consumes the renderer's init-data frame locally: replies `Initialized` (byte 1) and does not forward that JSON frame. Cocoon's in-process extension host runs its own Ready/Initialized handshake and is already in RPC phase, so forwarding the renderer's init data made its RPCProtocol treat the JSON as an unknown RPC message.
 * - Forwards every post-handshake renderer RPC frame to Mountain as `MountainIPCInvoke` `cocoon:extensionHostMessage` with `{ data: number[], responseChannel }`.
 * - Forwards one frame at a time, in arrival order: the next `MountainIPCInvoke` is only issued after the previous one settles, so Mountain's awaited Cocoon relay preserves the renderer RPC frame order (documents/tabs deltas before the requests that depend on them).
 * - Drops the renderer's duplicate `Acknowledged` frames (RPC message type 5). Cocoon's own `RPCProtocol` endpoint on the ext-host socket acknowledges every ext-host request in `_receiveRequest` before invoking the handler, so the renderer's acknowledgement (emitted only because `AttachExtHost` relays every ext-host frame to the renderer too) is a second, redundant ack. The ext host's `_onDidReceiveAcknowledge` is idempotent; dropping it removes roughly a third of the forwarded traffic.
 * - Prioritizes every renderer request/notification (`rpcProtocol` message types 1-4) and cancel (6) ahead of reply frames (7-12). Renderer document/editor deltas (`$acceptDocumentsAndEditorsDelta`, `$acceptModelChanged`, ...) and activation/configuration requests travel here; if they queue behind the renderer's replies to ext-host main-thread requests (which Cocoon answers itself) provider requests overtake them and the ext host logs `Unable to retrieve document from URI`. Priority is bounded: at most `MaxPriorityBurst` request frames are sent before one normal reply frame whenever replies are waiting, so the reply lane (needed for renderer-owned shapes such as `MainThreadDebugServiceShape`) always progresses under continuous request traffic. Arrival order is kept inside each lane; replies are matched by request id and may safely be reordered after later renderer requests.
 * - Relays `cocoon:extensionHostReply` Tauri events back into `port1` as bytes, so renderer-to-Cocoon requests and replies complete. Replies that arrive before `Initialized` is posted are queued and delivered after it, in order, so the renderer's handshake listener never sees an RPC frame as an unexpected handshake message.
 *
 * ## Limits
 *
 * - Only the `vscode:startExtensionHostMessagePortResult` channel is served. The shared-process port is served by Rest's IPC renderer polyfill; unrelated Electron channels are left untouched.
 * - One active port per document is relayed at a time; a new acquire replaces the relay target and discards the previous port's queued replies.
 */

import { Origin } from "@codeeditorland/common/Target/Function/Origin.js";

import {
	ScheduleTimeout,
	SystemClock,
	type Clock,
} from "@codeeditorland/common/Target/Function/Clock.js";

import { listen } from "@tauri-apps/api/event";

let ActivePort: MessagePort | undefined;

let HandshakeComplete = false;

let QueuedReplies: Uint8Array[] = [];

let ReplyListenerInstalled = false;

type ForwardFrame = {
	Data: Uint8Array;

	ResponseChannel: string;
};

/** Renderer requests/notifications and cancels: ext-host state and activation depend on these. */
const PriorityForwards: ForwardFrame[] = [];

/** Renderer replies (7-12) and any unrecognized frame, in arrival order. */
const PendingForwards: ForwardFrame[] = [];

/**
 * RPCProtocol message types that carry renderer requests/notifications
 * (RequestJSONArgs 1/2, RequestMixedArgs 3/4) or a cancel (6).
 */
const RequestMessageTypes = new Set([1, 2, 3, 4, 6]);

/** RPCProtocol `Acknowledged` message type: redundant from the renderer. */
const AcknowledgedMessageType = 5;

/** Whether a renderer RPC frame is a request, notification or cancel. */
const IsRequestFrame = (Data: Uint8Array): boolean =>
	RequestMessageTypes.has(Data[0] ?? 0);

/**
 * At most this many consecutive request frames before one normal reply frame.
 * Large enough that document/editor deltas stay fresh (attempt 15's all-request
 * priority had the best builtin residual), while still guaranteeing bounded
 * progress for the reply lane under continuous request traffic.
 */
const MaxPriorityBurst = 32;

let PriorityBurst = 0;

/** Picks the next frame: bounded request burst, then one normal reply frame. */
const NextForward = (): ForwardFrame | undefined => {
	const HasPriority = PriorityForwards.length > 0;

	const HasNormal = PendingForwards.length > 0;

	if (HasPriority && (!HasNormal || PriorityBurst < MaxPriorityBurst)) {
		PriorityBurst += 1;

		return PriorityForwards.shift();
	}

	if (HasNormal) {
		PriorityBurst = 0;

		return PendingForwards.shift();
	}

	return undefined;
};

let ForwardBusy = false;

/** Sends the next queued renderer RPC frame once the previous one settled. */
const PumpForwards = (): void => {
	if (ForwardBusy) return;

	const Next = NextForward();

	if (!Next) return;

	const Host = window as any;

	const Invoke =
		Host.__TAURI__?.core?.invoke ??
		Host.__TAURI__?.invoke ??
		Host.__TAURI_INTERNALS__?.invoke;

	if (typeof Invoke !== "function") {
		PumpForwards();

		return;
	}

	ForwardBusy = true;

	let Settled: Promise<unknown>;

	try {
		Settled = Promise.resolve(
			Invoke("MountainIPCInvoke", {
				// Typed origin stamp: the renderer relay enters through Wind.
				Origin: Origin.Wind,

				method: "cocoon:extensionHostMessage",

				params: [
					{
						data: Array.from(Next.Data),

						responseChannel: Next.ResponseChannel,
					},
				],
			}),
		);
	} catch {
		Settled = Promise.resolve();
	}

	Settled.catch(() => {}).then(() => {
		ForwardBusy = false;

		PumpForwards();
	});
};

const Forward = (ResponseChannel: string, Data: Uint8Array): void => {
	// Keep one `cocoon:extensionHostMessage` invoke in flight at a time.
	// Mountain awaits the Cocoon notification before answering, so this chain
	// preserves the renderer's RPC frame order end to end: a document/editor
	// delta or tab-model snapshot is written to the ext host before the next
	// frame (e.g. the language-feature request that reads it) is relayed.
	const Frame: ForwardFrame = {
		Data: Uint8Array.from(Data),

		ResponseChannel,
	};

	// The renderer's acknowledgement duplicates the one Cocoon's RPCProtocol
	// already sent to the ext host for the same request. Drop it before it
	// consumes a relay slot.
	if ((Frame.Data[0] ?? 0) === AcknowledgedMessageType) return;

	// Renderer requests/notifications (document/editor deltas, activation,
	// configuration) must not wait behind the renderer's replies to ext-host
	// main-thread requests (Cocoon answers those itself), which dominate the
	// traffic. NextForward caps the burst so replies can never starve.
	(IsRequestFrame(Frame.Data) ? PriorityForwards : PendingForwards).push(
		Frame,
	);

	PumpForwards();
};

/** Post one reply frame to the active renderer port. */
const Deliver = (Bytes: Uint8Array): void => {
	if (!ActivePort) return;

	try {
		ActivePort.postMessage(Bytes);
	} catch {}
};

const OnReply = (Event: { payload?: { data?: number[] } }): void => {
	const Data = Event?.payload?.data;

	if (!ActivePort || !Array.isArray(Data)) return;

	const Bytes = Uint8Array.from(Data);

	// The renderer installs its RPCProtocol only after `_performHandshake`
	// resolves. Cocoon's extension host starts RPC independently, so early
	// frames can arrive before `Initialized` has been posted; hold them and
	// flush them right after it so the handshake listener never logs them as
	// unexpected messages and no frame is lost.
	if (!HandshakeComplete) {
		QueuedReplies.push(Bytes);

		return;
	}

	Deliver(Bytes);
};

const InstallReplyListener = (): void => {
	if (ReplyListenerInstalled) return;

	ReplyListenerInstalled = true;

	const TauriListen = (window as any).__TAURI__?.event?.listen;

	if (typeof TauriListen === "function") {
		try {
			Promise.resolve(
				TauriListen("cocoon:extensionHostReply", OnReply),
			).catch(() => {
				ReplyListenerInstalled = false;
			});
		} catch {
			ReplyListenerInstalled = false;
		}
	} else {
		try {
			Promise.resolve(
				listen("cocoon:extensionHostReply", OnReply as any),
			).catch(() => {
				ReplyListenerInstalled = false;
			});
		} catch {
			ReplyListenerInstalled = false;
		}
	}
};

/** Create the extension-host MessagePort and relay its RPC frames through Cocoon. */
export default function AcquireExtensionHostPort(
	ResponseChannel: string,

	Nonce: string,

	Clock: Clock = SystemClock,
): void {
	if (!ResponseChannel.includes("startExtensionHostMessagePortResult")) {
		return;
	}

	const { port1, port2 } = new MessageChannel();

	ActivePort = port1;

	HandshakeComplete = false;

	QueuedReplies = [];

	PriorityBurst = 0;

	window.postMessage(Nonce, "*", [port2]);

	port1.start();

	InstallReplyListener();

	port1.onmessage = (Event: MessageEvent) => {
		const Data = Event.data;

		const Bytes =
			Data instanceof Uint8Array
				? Data
				: Data instanceof ArrayBuffer
					? new Uint8Array(Data)
					: undefined;

		const Length = Bytes?.byteLength ?? 0;

		if (!HandshakeComplete) {
			if (Bytes && Length > 1) {
				// The renderer's init-data JSON is consumed here. Cocoon's
				// extension host already completed its own handshake and is in
				// RPC phase; forwarding this raw JSON made its RPCProtocol log
				// `received unexpected message` and dump the oversized buffer.
				HandshakeComplete = true;

				// MessageType.Initialized → byte 1
				port1.postMessage(new Uint8Array([1]));

				const Pending = QueuedReplies;

				QueuedReplies = [];

				for (const Frame of Pending) Deliver(Frame);
			}

			return;
		}

		if (Bytes && Length > 0) Forward(ResponseChannel, Bytes);
	};

	// Send Ready after VS Code's onMessage listener is installed.
	ScheduleTimeout(
		Clock,
		() => {
			if (ActivePort !== port1 || HandshakeComplete) return;

			port1.postMessage(new Uint8Array([2]));
		},
		50,
	);
}
