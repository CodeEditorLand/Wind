/**
 * # Wind/Source/Function/MessagePort/AcquireExtensionHostPort: Cocoon-backed extension-host MessagePort
 *
 * ## Contract
 *
 * - `Acquire(ResponseChannel, Nonce)`: for the extension-host handshake channel only, creates a MessagePort pair, posts `port2` to the window under `Nonce`, and drives VS Code's Ready/Initialized handshake on `port1`.
 * - Consumes the renderer's init-data frame locally: replies `Initialized` (byte 1) and does not forward that JSON frame. Cocoon's in-process extension host runs its own Ready/Initialized handshake and is already in RPC phase, so forwarding the renderer's init data made its RPCProtocol treat the JSON as an unknown RPC message.
 * - Forwards every post-handshake renderer RPC frame to Mountain as `MountainIPCInvoke` `cocoon:extensionHostMessage` with `{ data: number[], responseChannel }`.
 * - Forwards one frame at a time, in arrival order: the next `MountainIPCInvoke` is only issued after the previous one settles, so Mountain's awaited Cocoon relay preserves the renderer RPC frame order (documents/tabs deltas before the requests that depend on them).
 * - Relays `cocoon:extensionHostReply` Tauri events back into `port1` as bytes, so renderer-to-Cocoon requests and replies complete. Replies that arrive before `Initialized` is posted are queued and delivered after it, in order, so the renderer's handshake listener never sees an RPC frame as an unexpected handshake message.
 *
 * ## Limits
 *
 * - Only the `vscode:startExtensionHostMessagePortResult` channel is served. The shared-process port is served by Rest's IPC renderer polyfill; unrelated Electron channels are left untouched.
 * - One active port per document is relayed at a time; a new acquire replaces the relay target and discards the previous port's queued replies.
 */

import { listen } from "@tauri-apps/api/event";

let ActivePort: MessagePort | undefined;

let HandshakeComplete = false;

let QueuedReplies: Uint8Array[] = [];

let ReplyListenerInstalled = false;

const PendingForwards: Array<{
	Data: Uint8Array;

	ResponseChannel: string;
}> = [];

let ForwardBusy = false;

/** Sends the next queued renderer RPC frame once the previous one settled. */
const PumpForwards = (): void => {
	if (ForwardBusy) return;

	const Next = PendingForwards.shift();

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
	PendingForwards.push({
		Data: Uint8Array.from(Data),

		ResponseChannel,
	});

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
): void {
	if (!ResponseChannel.includes("startExtensionHostMessagePortResult")) {
		return;
	}

	const { port1, port2 } = new MessageChannel();

	ActivePort = port1;

	HandshakeComplete = false;

	QueuedReplies = [];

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
	setTimeout(() => {
		if (ActivePort !== port1 || HandshakeComplete) return;

		port1.postMessage(new Uint8Array([2]));
	}, 50);
}
