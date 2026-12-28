/** Renderer `IMainProcessService` over the Tauri IPC binary framing. */

import type TauriChannelHandle from "./TauriChannelHandle.js";

import type TauriChannelProtocol from "./TauriChannelProtocol.js";

export default interface Interface {

	getChannel(ChannelName: string): TauriChannelHandle;

	registerChannel(ChannelName: string, Channel: unknown): void;

	dispose(): void;

	readonly protocol: TauriChannelProtocol;
}
