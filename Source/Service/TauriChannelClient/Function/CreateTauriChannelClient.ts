/**
 * Build the renderer `IMainProcessService`/`ChannelClient` over the Tauri IPC
 * binary framing, reusing vanilla `IPCClient`/`VSBuffer` from Rest.
 */

import ResolveRestModuleBase from "../../../Function/Rest/ResolveRestModuleBase.js";

import type TauriChannelClient from "../Type/TauriChannelClient.js";

import type TauriChannelHandle from "../Type/TauriChannelHandle.js";

import type TauriChannelOptions from "../Type/TauriChannelOptions.js";

import type VSBufferLike from "../../../Types/Type/VSBufferLike.js";

import CreateTauriChannelProtocol from "./CreateTauriChannelProtocol.js";

export default async (
	Options: TauriChannelOptions = {},
): Promise<TauriChannelClient> => {
	// The Rest `out/` tree is generated and outside Wind's `rootDir`; a computed
	// specifier keeps the TypeScript program from following it (TS6059/TS6307)
	// while `ResolveRestModuleBase` supplies the runtime base: the repository
	// layout under Node/vitest, or `/Static/Application/vs/base` inside a
	// webview where the packaged host serves the compiled tree.
	const RestBase = ResolveRestModuleBase(Options.RestBase);

	let VSBuffer: { wrap(Bytes: Uint8Array): VSBufferLike };

	let IPCClient: new (Protocol: unknown, Context: unknown) => any;

	try {
		({ VSBuffer } = (await import(
			/* @vite-ignore */
			`${RestBase}/common/buffer.js`
		)) as {
			VSBuffer: { wrap(Bytes: Uint8Array): VSBufferLike };
		});

		({ IPCClient } = (await import(
			/* @vite-ignore */
			`${RestBase}/parts/ipc/common/ipc.js`
		)) as { IPCClient: new (Protocol: unknown, Context: unknown) => any });
	} catch (Cause) {
		throw new Error(
			`TauriChannelClient unavailable: Rest compiled base modules could not be loaded from ${RestBase} (${
				Cause instanceof Error ? Cause.message : String(Cause)
			})`,
		);
	}

	const Protocol = CreateTauriChannelProtocol({
		...Options,

		Wrap: (Bytes: Uint8Array) => VSBuffer.wrap(Bytes),
	});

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
