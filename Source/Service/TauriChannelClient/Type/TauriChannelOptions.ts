/** Options for the renderer protocol/client. */

import type ChannelInvoke from "./ChannelInvoke.js";

import type ChannelListen from "./ChannelListen.js";

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

export default interface Interface {
	readonly Invoke?: ChannelInvoke | undefined;

	readonly Listen?: ChannelListen | undefined;

	/**
	 * Wrap received frame bytes into the message object handed to protocol
	 * listeners. `CreateTauriChannelClient` passes Rest's real `VSBuffer.wrap`
	 * (the vanilla `ChannelClient` needs `slice`); the bare protocol defaults to
	 * a `{ buffer, byteLength }` object.
	 */
	readonly Wrap?: ((Bytes: Uint8Array) => VSBufferLike) | undefined;

	/**
	 * Base URL/directory of Rest's compiled `out/vs/base` modules. Defaults to
	 * `ResolveRestModuleBase()`: the explicit global, the webview
	 * `/Static/Application/vs/base` mount, or the repository layout.
	 */
	readonly RestBase?: string | undefined;
}
