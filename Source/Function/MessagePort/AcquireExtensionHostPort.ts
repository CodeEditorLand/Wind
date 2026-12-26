/**
 * # Wind/Source/Function/MessagePort/AcquireExtensionHostPort: Cocoon-backed extension-host MessagePort
 *
 * ## Contract
 *
 * - `Acquire(ResponseChannel, Nonce)`: for the extension-host handshake channel only, creates a MessagePort pair, posts `port2` to the window under `Nonce`, and drives VS Code's Ready/Initialized handshake on `port1`.
 * - Forwards the init-data frame and every post-handshake RPC frame to Mountain as `MountainIPCInvoke` `cocoon:extensionHostMessage` with `{ data: number[], responseChannel }`.
 * - Relays `cocoon:extensionHostReply` Tauri events back into `port1` as bytes, so renderer-to-Cocoon requests and replies complete.
 *
 * ## Limits
 *
 * - Only the `vscode:startExtensionHostMessagePortResult` channel is served. The shared-process port is served by Rest's IPC renderer polyfill; unrelated Electron channels are left untouched.
 * - One active port per document is relayed at a time; a new acquire replaces the relay target.
 */

import { listen } from "@tauri-apps/api/event";

let ActivePort: MessagePort | undefined;

let ReplyListenerInstalled = false;

const Forward = (ResponseChannel: string, Data: Uint8Array): void => {

	const Host = window as any;

	const Invoke =
		Host.__TAURI__?.core?.invoke ??
		Host.__TAURI__?.invoke ??
		Host.__TAURI_INTERNALS__?.invoke;

	if (typeof Invoke !== "function") return;

	try {
		Promise.resolve(
			Invoke("MountainIPCInvoke", {
				method: "cocoon:extensionHostMessage",

				params: [
					{
						data: Array.from(Data),

						responseChannel: ResponseChannel,
					},
				],
			}),
		).catch(() => {});
	} catch {}
};

const OnReply = (Event: { payload?: { data?: number[] } }): void => {

	const Data = Event?.payload?.data;

	if (!ActivePort || !Array.isArray(Data)) return;

	try {
		ActivePort.postMessage(Uint8Array.from(Data));
	} catch {}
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

	window.postMessage(Nonce, "*", [port2]);

	port1.start();

	InstallReplyListener();

	let HandshakeComplete = false;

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
				HandshakeComplete = true;

				Forward(ResponseChannel, Bytes);

				// MessageType.Initialized → byte 1
				port1.postMessage(new Uint8Array([1]));
			}

			return;
		}

		if (Bytes && Length > 0) Forward(ResponseChannel, Bytes);
	};

	// Send Ready after VS Code's onMessage listener is installed.
	setTimeout(() => {
		port1.postMessage(new Uint8Array([2]));
	}, 50);
}
