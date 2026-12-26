/**
 * Build the renderer `IMainProcessService`/`ChannelClient` over the Tauri IPC
 * binary framing, reusing vanilla `IPCClient`/`VSBuffer` from Rest.
 */

import CreateTauriChannelProtocol from "./CreateTauriChannelProtocol.js";

import type TauriChannelClient from "../Type/TauriChannelClient.js";

import type TauriChannelHandle from "../Type/TauriChannelHandle.js";

import type TauriChannelOptions from "../Type/TauriChannelOptions.js";

import type VSBufferLike from "../Type/VSBufferLike.js";

export default async (
	Options: TauriChannelOptions = {},
): Promise<TauriChannelClient> => {

	// The Rest `out/` tree is generated and outside Wind's `rootDir`; a computed
	// specifier keeps the TypeScript program from following it (TS6059/TS6307)
	// while the runtime resolves the same path.
	const RestOut = "../../../../Rest/Target/Microsoft/VSCode/out/vs/base";

	const { VSBuffer } = (await import(
		/* @vite-ignore */
		`${RestOut}/common/buffer.js`
	)) as {
		VSBuffer: { wrap(Bytes: Uint8Array): VSBufferLike };
	};

	const Protocol = CreateTauriChannelProtocol({
		...Options,

		Wrap: (Bytes: Uint8Array) => VSBuffer.wrap(Bytes),
	});

	const { IPCClient } = (await import(
		/* @vite-ignore */
		`${RestOut}/parts/ipc/common/ipc.js`
	)) as { IPCClient: new (Protocol: unknown, Context: unknown) => any };

	const Client = new IPCClient(Protocol, "renderer");

	return {
		dispose: () => {
			try {
				Client.dispose();
			} finally {
				Protocol.dispose();
			}
		},

		getChannel: (ChannelName: string) =>
			Client.getChannel(ChannelName) as TauriChannelHandle,

		protocol: Protocol,

		registerChannel: (ChannelName: string, Channel: unknown) =>
			Client.registerChannel(ChannelName, Channel),
	};
};
